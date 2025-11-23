import * as cheerio from 'cheerio';

export interface ScrapedContent {
  url: string;
  title: string;
  sections: Record<string, string[]>;
  links: Array<{url: string, text: string, context: string}>;
  metadata: {
    sources: {subreddits: number, twitters: number, discords: number};
    scrapedAt: string;
  };
}

export async function scrapeLatestIssue(): Promise<ScrapedContent> {
  // Step 1: Get the latest issue URL from homepage
  const homepageResponse = await fetch('https://news.smol.ai/', {
    headers: {
      'User-Agent': 'AI-Newsletter-Bot/1.0 (newsletter-bot@example.com)'
    }
  });

  const homepageHtml = await homepageResponse.text();
  const $home = cheerio.load(homepageHtml);

  // Find first link that matches /issues/ pattern
  let latestIssueUrl = '';
  $home('a[href*="/issues/"]').each((i, el) => {
    if (i === 0) {
      latestIssueUrl = $home(el).attr('href') || '';
    }
  });

  if (!latestIssueUrl) {
    throw new Error('Could not find latest issue URL');
  }

  // Make absolute URL
  if (!latestIssueUrl.startsWith('http')) {
    latestIssueUrl = `https://news.smol.ai${latestIssueUrl}`;
  }

  // Step 2: Scrape the actual issue
  await new Promise(resolve => setTimeout(resolve, 2000)); // Rate limiting

  const issueResponse = await fetch(latestIssueUrl, {
    headers: {
      'User-Agent': 'AI-Newsletter-Bot/1.0 (newsletter-bot@example.com)'
    }
  });

  const issueHtml = await issueResponse.text();
  const $ = cheerio.load(issueHtml);

  // Extract title
  const title = $('h1').first().text().trim();

  // Extract sections
  const sections: Record<string, string[]> = {};
  $('h2, h3').each((i, heading) => {
    const sectionTitle = $(heading).text().trim();
    const items: string[] = [];

    // Get content until next heading
    $(heading).nextUntil('h2, h3').each((j, el) => {
      const text = $(el).text().trim();
      if (text) items.push(text);
    });

    sections[sectionTitle] = items;
  });

  // Extract all links with context
  const links: Array<{url: string, text: string, context: string}> = [];
  $('a').each((i, el) => {
    const href = $(el).attr('href');
    const text = $(el).text().trim();
    const parent = $(el).parent().text().trim();

    if (href && !href.startsWith('#')) {
      links.push({
        url: href.startsWith('http') ? href : `https://news.smol.ai${href}`,
        text,
        context: parent.substring(0, 200)
      });
    }
  });

  // Extract metadata
  const metadataText = $('p').first().text();
  const subreddits = parseInt(metadataText.match(/(\d+) subreddits/)?.[1] || '0');
  const twitters = parseInt(metadataText.match(/(\d+) Twitters/)?.[1] || '0');
  const discords = parseInt(metadataText.match(/(\d+) Discords/)?.[1] || '0');

  return {
    url: latestIssueUrl,
    title,
    sections,
    links,
    metadata: {
      sources: { subreddits, twitters, discords },
      scrapedAt: new Date().toISOString()
    }
  };
}
