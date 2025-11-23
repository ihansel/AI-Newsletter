import { createClient } from '@supabase/supabase-js';
import { summarizeContent, generateEmbedding } from './ai';

export async function processEdition(
  supabaseUrl: string,
  supabaseKey: string,
  openaiKey: string,
  editionId: string
) {
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Get all unprocessed content items
  const { data: items, error } = await supabase
    .from('content_items')
    .select('*')
    .eq('edition_id', editionId)
    .is('embedding', null);

  if (error) throw error;

  // Process each item
  for (const item of items || []) {
    try {
      // Generate embedding
      const embedding = await generateEmbedding(openaiKey, item.content);

      // Update with embedding
      await supabase
        .from('content_items')
        .update({ embedding })
        .eq('id', item.id);

      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (err) {
      console.error(`Failed to process item ${item.id}:`, err);
    }
  }

  // Update edition status
  await supabase
    .from('newsletter_editions')
    .update({ processing_status: 'processed' })
    .eq('id', editionId);
}
