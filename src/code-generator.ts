import OpenAI from 'openai';

const SYSTEM_PROMPT = `You are an expert developer who creates clean, working code examples.
Generate complete, production-ready code that demonstrates AI concepts.

Requirements:
- Use TypeScript for web apps
- Include all necessary imports
- Add error handling
- Include comments explaining key concepts
- Make it a complete, runnable example
- Keep dependencies minimal`;

const FEW_SHOT_EXAMPLES = `
Example 1 - User asks for RAG demo:
\`\`\`typescript
import { OpenAI } from 'openai';
import { createClient } from '@supabase/supabase-js';

// Simple RAG implementation
async function searchAndAnswer(question: string) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
  const openai = new OpenAI({ apiKey: OPENAI_KEY });

  // 1. Generate embedding for question
  const embeddingResponse = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: question
  });
  const questionEmbedding = embeddingResponse.data[0].embedding;

  // 2. Find similar documents
  const { data: docs } = await supabase.rpc('match_documents', {
    query_embedding: questionEmbedding,
    match_threshold: 0.78,
    match_count: 5
  });

  // 3. Create context from documents
  const context = docs.map(d => d.content).join('\\n\\n');

  // 4. Generate answer with context
  const completion = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: 'Answer based only on the context provided.' },
      { role: 'user', content: \`Context: \${context}\\n\\nQuestion: \${question}\` }
    ]
  });

  return completion.choices[0].message.content;
}
\`\`\`
`;

export async function generateCodeDemo(
  apiKey: string,
  topic: string,
  relatedContent: string[]
): Promise<{ code: string; title: string; description: string; language: string }> {
  const openai = new OpenAI({ apiKey });

  const userPrompt = `
Based on these AI news items:
${relatedContent.join('\n---\n')}

Generate a working code demo that demonstrates: ${topic}

The demo should:
1. Be a complete, runnable example
2. Demonstrate the key concept clearly
3. Include practical use case
4. Have proper error handling
5. Be under 200 lines

Return ONLY valid JSON:
{
  "title": "Demo title",
  "description": "What this demo does",
  "language": "typescript" or "python",
  "code": "complete code here"
}
`;

  const completion = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT + '\n\n' + FEW_SHOT_EXAMPLES },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.7,
    max_tokens: 2000
  });

  const response = completion.choices[0].message.content || '{}';
  const demo = JSON.parse(response);

  return demo;
}
