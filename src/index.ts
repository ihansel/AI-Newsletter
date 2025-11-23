import { createClient } from '@supabase/supabase-js';
import { scrapeLatestIssue } from './scraper';
import { saveScrapedContent } from './database';
import { processEdition } from './processor';
import { sendNewsletter, sendWeeklyDigest } from './email';
import { getRankedContentForUser } from './personalization';
import { withRetry } from './retry';
import { generateCodeDemo } from './code-generator';
import { validateCodeSyntax, scanForDangerousPatterns } from './code-validator';
import { executeCodeSafely } from './code-execution';

export interface Env {
  SUPABASE_URL: string;
  SUPABASE_KEY: string;
  OPENAI_API_KEY: string;
  RESEND_API_KEY: string;
  E2B_API_KEY: string;
}

async function handleDailyNewsletter(env: Env) {
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);
  let workflowId: string;

  try {
    // Create workflow run
    const { data: workflow } = await supabase
      .from('workflow_runs')
      .insert({ stage: 'started', status: 'running' })
      .select()
      .single();
    workflowId = workflow.id;

    // Checkpoint: Scraping
    await supabase.from('workflow_runs')
      .update({ stage: 'scraping' })
      .eq('id', workflowId);

    console.log('Scraping news.smol.ai...');
    const content = await withRetry(() => scrapeLatestIssue());

    // Checkpoint: Saving
    await supabase.from('workflow_runs')
      .update({ stage: 'saving' })
      .eq('id', workflowId);

    console.log('Saving to database...');
    const edition = await saveScrapedContent(
      env.SUPABASE_URL,
      env.SUPABASE_KEY,
      content
    );

    // Checkpoint: Processing
    await supabase.from('workflow_runs')
      .update({
        stage: 'processing',
        checkpoint_data: { edition_id: edition.id }
      })
      .eq('id', workflowId);

    console.log('Processing with AI...');
    await processEdition(
      env.SUPABASE_URL,
      env.SUPABASE_KEY,
      env.OPENAI_API_KEY,
      edition.id
    );

    // Generate code demos
    console.log('Generating code demos...');
    const { data: topItems } = await supabase
      .from('content_items')
      .select('tags, content')
      .eq('edition_id', edition.id)
      .order('created_at', { ascending: false })
      .limit(10);

    // Count tag frequency
    const tagCounts: Record<string, number> = {};
    for (const item of topItems || []) {
      for (const tag of item.tags || []) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    // Get top 3 tags
    const topTags = Object.entries(tagCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([tag]) => tag);

    const generatedDemos = [];

    // Generate demos for top tags
    for (const tag of topTags) {
      try {
        // Get related content
        const { data: relatedItems } = await supabase
          .from('content_items')
          .select('content')
          .eq('edition_id', edition.id)
          .contains('tags', [tag])
          .limit(3);

        const relatedContent = relatedItems?.map(i => i.content) || [];

        // Generate demo
        const demo = await generateCodeDemo(
          env.OPENAI_API_KEY,
          tag,
          relatedContent
        );

        // Validate
        const syntaxCheck = validateCodeSyntax(demo.code, demo.language);
        if (!syntaxCheck.valid) {
          console.error(`Generated code has syntax errors: ${syntaxCheck.error}`);
          continue;
        }

        const safetyCheck = scanForDangerousPatterns(demo.code);
        if (!safetyCheck.safe) {
          console.error(`Generated code has safety issues: ${safetyCheck.issues.join(', ')}`);
          continue;
        }

        // Execute in E2B
        const execution = await executeCodeSafely(
          env.E2B_API_KEY,
          demo.code,
          demo.language as any
        );

        // Save artifact
        await supabase.from('code_artifacts').insert({
          edition_id: edition.id,
          title: demo.title,
          description: demo.description,
          code: demo.code,
          language: demo.language,
          execution_status: execution.success ? 'success' : 'failed'
        });

        generatedDemos.push(demo);

      } catch (error) {
        console.error(`Failed to generate demo for ${tag}:`, error);
      }
    }

    // Checkpoint: Sending
    await supabase.from('workflow_runs')
      .update({ stage: 'sending' })
      .eq('id', workflowId);

    console.log('Sending emails...');
    const { data: users } = await supabase
      .from('users')
      .select('*')
      .eq('is_active', true);

    const date = new Date().toISOString().split('T')[0];

    for (const user of users || []) {
      try {
        // Get personalized content
        const rankedItems = await getRankedContentForUser(
          env.SUPABASE_URL,
          env.SUPABASE_KEY,
          user.id,
          edition.id,
          5
        );

        // Send personalized email
        const emailData = await sendNewsletter(
          env.RESEND_API_KEY,
          user.email,
          rankedItems.map(item => ({
            title: item.title,
            summary: item.content,
            url: item.url || '',
            tags: item.tags
          })),
          date,
          generatedDemos,
          user.id,
          edition.id
        );

        // Track delivery
        await supabase.from('email_deliveries').insert({
          user_id: user.id,
          edition_id: edition.id,
          resend_id: emailData?.id,
          sent_at: new Date().toISOString(),
          status: 'sent'
        });

        // Rate limiting - max 2 requests/sec for Resend
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error(`Failed to send email to ${user.email}:`, error);
      }
    }

    // Mark complete
    await supabase.from('workflow_runs')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString()
      })
      .eq('id', workflowId);

    console.log('Newsletter generation complete!');

  } catch (error: any) {
    console.error('Workflow failed:', error);

    // Save error
    await supabase.from('workflow_runs')
      .update({
        status: 'failed',
        error_message: error.message,
        completed_at: new Date().toISOString()
      })
      .eq('id', workflowId!);

    throw error;
  }
}

async function handleWeeklyDigest(env: Env) {
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

  // Get editions from past 7 days
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const { data: editions } = await supabase
    .from('newsletter_editions')
    .select('*, content_items(*), code_artifacts(*)')
    .gte('published_date', weekAgo.toISOString().split('T')[0])
    .order('published_date', { ascending: false });

  // Aggregate top stories
  const allItems = editions?.flatMap(e => e.content_items) || [];

  // Get most engaged content
  const { data: topEngaged } = await supabase
    .from('content_interactions')
    .select('content_item_id, content_items(*)')
    .gte('created_at', weekAgo.toISOString())
    .order('created_at', { ascending: false })
    .limit(10);

  // Get trending topics
  const tagCounts: Record<string, number> = {};
  for (const item of allItems) {
    for (const tag of item.tags || []) {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }

  const trendingTopics = Object.entries(tagCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  // Send weekly digest
  const { data: users } = await supabase
    .from('users')
    .select('*')
    .eq('is_active', true);

  for (const user of users || []) {
    await sendWeeklyDigest(
      env.RESEND_API_KEY,
      user.email,
      {
        topStories: topEngaged?.map(e => e.content_items) || [],
        trendingTopics,
        demosThisWeek: editions?.flatMap(e => e.code_artifacts) || []
      }
    );
  }
}

export default {
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    const now = new Date();
    const dayOfWeek = now.getUTCDay();

    // Sunday = 0, so weekly digest on Sundays
    if (dayOfWeek === 0) {
      console.log('Running weekly digest...');
      await handleWeeklyDigest(env);
    } else {
      console.log('Running daily newsletter...');
      await handleDailyNewsletter(env);
    }
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

    // Subscription API
    if (url.pathname === '/api/subscribe' && request.method === 'POST') {
      try {
        const { email, topics } = await request.json() as { email: string; topics: string[] };

        const { data, error } = await supabase
          .from('users')
          .insert({
            email,
            preferences: { topics, weights: {} }
          })
          .select()
          .single();

        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' }
          });
        }

        return new Response(JSON.stringify({ success: true, user: data }), {
          headers: { 'Content-Type': 'application/json' }
        });
      } catch (error: any) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    // Open tracking pixel
    if (url.pathname.startsWith('/track/open/')) {
      const parts = url.pathname.split('/');
      const userId = parts[3];
      const editionId = parts[4];

      await supabase.from('content_interactions').insert({
        user_id: userId,
        content_item_id: editionId,
        interaction_type: 'opened',
        interaction_weight: 1.0
      });

      // Return 1x1 transparent GIF
      const gif = new Uint8Array([
        0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00,
        0x01, 0x00, 0x00, 0x00, 0x00, 0x21, 0xf9, 0x04,
        0x01, 0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00,
        0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02,
        0x02, 0x44, 0x01, 0x00, 0x3b
      ]);

      return new Response(gif, {
        headers: { 'Content-Type': 'image/gif' }
      });
    }

    // Click tracking
    if (url.pathname.startsWith('/track/click/')) {
      const parts = url.pathname.split('/');
      const userId = parts[3];
      const itemId = parts[4];
      const targetUrl = url.searchParams.get('url');

      await supabase.from('content_interactions').insert({
        user_id: userId,
        content_item_id: itemId,
        interaction_type: 'clicked',
        interaction_weight: 2.0
      });

      return Response.redirect(targetUrl || 'https://news.smol.ai', 302);
    }

    // Resend webhook handler
    if (url.pathname === '/webhooks/resend' && request.method === 'POST') {
      const event = await request.json() as any;

      if (event.type === 'email.delivered') {
        await supabase.from('email_deliveries')
          .update({
            status: 'delivered',
            delivered_at: new Date().toISOString()
          })
          .eq('resend_id', event.data.email_id);
      }

      if (event.type === 'email.bounced') {
        // Mark user as inactive on hard bounce
        await supabase.from('users')
          .update({ is_active: false })
          .eq('email', event.data.to);
      }

      return new Response('OK', { status: 200 });
    }

    // Analytics API
    if (url.pathname === '/api/analytics') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);

      const [totalUsers, activeUsers, deliveries, demos, editions] = await Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }),
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('email_deliveries')
          .select('*')
          .gte('sent_at', weekAgo.toISOString()),
        supabase.from('code_artifacts')
          .select('*', { count: 'exact', head: true })
          .gte('created_at', weekAgo.toISOString()),
        supabase.from('newsletter_editions')
          .select('*', { count: 'exact', head: true })
          .gte('published_date', weekAgo.toISOString().split('T')[0])
      ]);

      const deliveryData = deliveries.data || [];
      const openRate = deliveryData.filter((d: any) => d.opened_at).length / deliveryData.length * 100 || 0;

      return new Response(JSON.stringify({
        totalUsers: totalUsers.count || 0,
        activeUsers: activeUsers.count || 0,
        avgOpenRate: openRate.toFixed(1),
        avgClickRate: '0.0',
        totalDemos: demos.count || 0,
        editionsThisWeek: editions.count || 0,
        topTopics: []
      }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    return new Response('Not found', { status: 404 });
  }
};
