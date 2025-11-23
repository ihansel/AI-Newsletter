import { createClient } from '@supabase/supabase-js';

export async function getRankedContentForUser(
  supabaseUrl: string,
  supabaseKey: string,
  userId: string,
  editionId: string,
  topN: number = 5
): Promise<any[]> {
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Get user preferences and interaction history
  const { data: user } = await supabase
    .from('users')
    .select('preferences')
    .eq('id', userId)
    .single();

  const { data: interactions } = await supabase
    .from('content_interactions')
    .select('content_item_id, interaction_weight, content_items(tags)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);

  // Calculate topic weights from interactions
  const topicWeights: Record<string, number> = {};
  for (const interaction of interactions || []) {
    const tags = (interaction as any).content_items?.tags || [];
    for (const tag of tags) {
      topicWeights[tag] = (topicWeights[tag] || 0) + (interaction.interaction_weight || 0);
    }
  }

  // Get all content items for this edition
  const { data: allItems } = await supabase
    .from('content_items')
    .select('*, embedding')
    .eq('edition_id', editionId);

  // Score each item
  const scoredItems = allItems?.map(item => {
    let score = 0;

    // Score based on matching tags
    for (const tag of item.tags || []) {
      if (topicWeights[tag]) {
        score += topicWeights[tag];
      }
      if (user?.preferences?.topics?.includes(tag)) {
        score += 2.0; // Boost for explicitly selected topics
      }
    }

    // TODO: Add collaborative filtering
    // TODO: Add content-based filtering with embeddings

    return { ...item, score };
  }) || [];

  // Sort by score and return top N
  return scoredItems
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
}
