import { createClient } from '@supabase/supabase-js';
import type { ScrapedContent } from './scraper';

export async function saveScrapedContent(
  supabaseUrl: string,
  supabaseKey: string,
  content: ScrapedContent
) {
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Save newsletter edition
  const { data: edition, error: editionError } = await supabase
    .from('newsletter_editions')
    .insert({
      source_url: content.url,
      published_date: extractDateFromUrl(content.url),
      raw_html: JSON.stringify(content),
      metadata: content.metadata,
      processing_status: 'scraped'
    })
    .select()
    .single();

  if (editionError) throw editionError;

  // Save individual content items
  const items = [];
  for (const [section, sectionItems] of Object.entries(content.sections)) {
    for (const item of sectionItems) {
      items.push({
        edition_id: edition.id,
        title: extractTitle(item),
        content: item,
        section,
        tags: extractTags(item)
      });
    }
  }

  const { error: itemsError } = await supabase
    .from('content_items')
    .insert(items);

  if (itemsError) throw itemsError;

  return edition;
}

function extractDateFromUrl(url: string): string {
  // Extract YY-MM-DD from URL like /issues/25-11-20-slug
  const match = url.match(/\/issues\/(\d{2})-(\d{2})-(\d{2})-/);
  if (match) {
    return `20${match[1]}-${match[2]}-${match[3]}`;
  }
  return new Date().toISOString().split('T')[0];
}

function extractTitle(text: string): string {
  // Get first sentence or first 100 chars
  const firstSentence = text.split(/[.!?]/)[0];
  return firstSentence.length > 100
    ? firstSentence.substring(0, 100) + '...'
    : firstSentence;
}

function extractTags(text: string): string[] {
  // Extract tags like `gpt-4`, `gemini-2`, etc.
  const tagPattern = /`([a-z0-9-]+)`/gi;
  const matches = text.matchAll(tagPattern);
  return Array.from(matches, m => m[1]);
}
