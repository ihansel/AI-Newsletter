# AI-Powered Newsletter System

An automated newsletter system that scrapes [news.smol.ai](https://news.smol.ai) daily, generates personalized AI summaries, creates working code demos, and delivers customized newsletters via email.

## Features

- 🤖 **Automated Daily Scraping**: Scrapes news.smol.ai every day at 9 AM UTC
- 🧠 **AI-Powered Processing**: Uses OpenAI to generate embeddings and summaries
- 📧 **Personalized Newsletters**: Each subscriber gets content ranked by their interests
- 💻 **Code Demo Generation**: Automatically creates 2-3 working code examples daily
- 📊 **Interaction Tracking**: Tracks opens, clicks, and engagement
- 📈 **Weekly Digests**: Summary of top stories and trending topics
- ⚡ **Serverless Architecture**: Runs on Cloudflare Workers for low cost and high reliability

## Tech Stack

- **Compute**: Cloudflare Workers
- **Database**: Supabase (PostgreSQL with pgvector)
- **Email**: Resend
- **AI**: OpenAI (GPT-4, text-embedding-3-small)
- **Code Execution**: E2B sandboxes
- **Email Templates**: React Email
- **Language**: TypeScript

## Project Structure

```
AI-Newsletter/
├── src/
│   ├── index.ts              # Main Cloudflare Worker handler
│   ├── scraper.ts            # News scraping logic
│   ├── database.ts           # Supabase integration
│   ├── ai.ts                 # OpenAI integration
│   ├── processor.ts          # Content processing pipeline
│   ├── email.ts              # Email sending with Resend
│   ├── personalization.ts    # Content ranking algorithm
│   ├── retry.ts              # Retry logic with exponential backoff
│   ├── code-execution.ts     # E2B sandbox integration
│   ├── code-generator.ts     # AI code generation
│   └── code-validator.ts     # Code safety validation
├── emails/
│   └── Newsletter.tsx        # React Email template
├── package.json
├── tsconfig.json
├── wrangler.toml             # Cloudflare Workers config
└── README.md
```

## Setup Instructions

### 1. Prerequisites

- Node.js 18+ installed
- Accounts created for:
  - [Cloudflare Workers](https://workers.cloudflare.com/)
  - [Supabase](https://supabase.com/)
  - [Resend](https://resend.com/)
  - [OpenAI](https://platform.openai.com/)
  - [E2B](https://e2b.dev/)

### 2. Database Setup

Create a new Supabase project and run this SQL in the SQL Editor:

```sql
-- Users and authentication
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  preferences JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true
);

-- Newsletter editions (daily issues)
CREATE TABLE newsletter_editions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_url TEXT NOT NULL,
  published_date DATE NOT NULL,
  scraped_at TIMESTAMPTZ DEFAULT NOW(),
  raw_html TEXT,
  metadata JSONB,
  processing_status TEXT DEFAULT 'pending'
);

-- Individual content items
CREATE TABLE content_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id UUID REFERENCES newsletter_editions(id),
  title TEXT,
  content TEXT,
  url TEXT,
  tags TEXT[],
  section TEXT,
  embedding vector(1536),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- User interactions for personalization
CREATE TABLE content_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  content_item_id UUID REFERENCES content_items(id),
  interaction_type TEXT,
  interaction_weight FLOAT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Generated code artifacts
CREATE TABLE code_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id UUID REFERENCES newsletter_editions(id),
  title TEXT,
  description TEXT,
  code TEXT,
  language TEXT,
  framework TEXT,
  demo_url TEXT,
  execution_status TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Email deliveries
CREATE TABLE email_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  edition_id UUID REFERENCES newsletter_editions(id),
  sent_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  opened_at TIMESTAMPTZ,
  status TEXT,
  resend_id TEXT
);

-- Workflow state for checkpointing
CREATE TABLE workflow_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id UUID REFERENCES newsletter_editions(id),
  stage TEXT,
  status TEXT,
  error_message TEXT,
  checkpoint_data JSONB,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Add indexes for performance
CREATE INDEX idx_content_items_embedding ON content_items
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX idx_content_items_tags ON content_items USING GIN (tags);
CREATE INDEX idx_interactions_user ON content_interactions(user_id);
CREATE INDEX idx_newsletter_date ON newsletter_editions(published_date);
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Add your secrets to Cloudflare Workers:

```bash
# Supabase
wrangler secret put SUPABASE_URL
# Enter: https://your-project.supabase.co

wrangler secret put SUPABASE_KEY
# Enter: your-supabase-anon-key

# OpenAI
wrangler secret put OPENAI_API_KEY
# Enter: sk-...

# Resend
wrangler secret put RESEND_API_KEY
# Enter: re_...

# E2B
wrangler secret put E2B_API_KEY
# Enter: your-e2b-key
```

### 5. Configure Resend Domain

1. Go to [Resend Dashboard](https://resend.com/domains)
2. Add your domain
3. Add DNS records provided by Resend:
   - SPF record
   - DKIM record
   - DMARC record
4. Wait for verification (24-48 hours)
5. Update `src/email.ts` with your domain:
   ```typescript
   from: 'AI Newsletter <newsletter@yourdomain.com>'
   ```

### 6. Deploy to Cloudflare Workers

```bash
# Deploy to production
wrangler deploy

# Test the scheduled job manually
wrangler deploy --test-scheduled
```

### 7. Add Test Subscribers

Use the API to add test users:

```bash
curl -X POST https://your-worker.workers.dev/api/subscribe \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "topics": ["LLM Models", "AI Research", "Developer Tools"]
  }'
```

## Development

```bash
# Run locally
npm run dev

# Type check
npm run type-check

# Deploy
npm run deploy
```

## API Endpoints

### Subscribe
```
POST /api/subscribe
Content-Type: application/json

{
  "email": "user@example.com",
  "topics": ["LLM Models", "RAG & Embeddings"]
}
```

### Analytics
```
GET /api/analytics

Response:
{
  "totalUsers": 100,
  "activeUsers": 95,
  "avgOpenRate": "45.2",
  "avgClickRate": "12.3",
  "totalDemos": 15,
  "editionsThisWeek": 7
}
```

### Tracking (automatic)
- Email opens: `GET /track/open/:userId/:editionId`
- Link clicks: `GET /track/click/:userId/:itemId?url=...`
- Resend webhooks: `POST /webhooks/resend`

## Cost Estimates

### MVP (< 100 subscribers)
- Cloudflare Workers: $5/month
- Supabase: Free tier
- E2B: Free with credits
- Resend: Free tier (3k emails/month)
- OpenAI: ~$10-20/month
- **Total: $15-25/month**

### Production (500 subscribers)
- Cloudflare Workers: $5/month
- Supabase Pro: $25/month
- E2B: ~$1/month
- Resend Pro: $20/month
- OpenAI: ~$50-75/month
- **Total: $100-125/month**

## Features Implemented

### Phase 1: MVP ✅
- [x] Daily scraping of news.smol.ai
- [x] Database storage in Supabase
- [x] AI embeddings generation
- [x] Email delivery via Resend
- [x] React Email templates

### Phase 2: Personalization ✅
- [x] User signup and preferences
- [x] Email open/click tracking
- [x] Personalized content ranking
- [x] Retry logic and error handling
- [x] Workflow checkpointing

### Phase 3: Advanced Features ✅
- [x] E2B code execution
- [x] AI code generation
- [x] Code safety validation
- [x] Weekly digest emails
- [x] Analytics API

## Monitoring

Check these regularly:
- Cloudflare Workers dashboard for execution logs
- Supabase dashboard for database usage
- Resend dashboard for email deliverability
- OpenAI usage dashboard for API costs

## Troubleshooting

### Newsletter not sending
1. Check Cloudflare cron logs
2. Verify Resend DNS records
3. Check API keys are set correctly
4. Review `workflow_runs` table for errors

### Code generation failing
1. Check OpenAI API credits
2. Review E2B execution logs
3. Verify code validation isn't too strict

### High costs
1. Review OpenAI token usage
2. Check for retry loops
3. Optimize embedding generation
4. Consider caching summaries

## Next Steps

1. **Test with beta users**: Add 10-20 test subscribers
2. **Create landing page**: Build a signup page
3. **Monitor first week**: Check logs daily
4. **Add unsubscribe flow**: Implement preferences page
5. **Scale gradually**: Add more subscribers incrementally

## License

MIT

## Support

For issues and questions, please check the implementation.md file or create an issue in the repository.
