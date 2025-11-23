import { Resend } from 'resend';
import { render } from '@react-email/render';
import Newsletter from '../emails/Newsletter';

interface NewsletterItem {
  title: string;
  summary: string;
  url: string;
  tags: string[];
}

interface DemoProps {
  title: string;
  description: string;
  code: string;
  language: string;
}

export async function sendNewsletter(
  resendKey: string,
  recipientEmail: string,
  items: NewsletterItem[],
  date: string,
  demos: DemoProps[] = [],
  userId?: string,
  editionId?: string
) {
  const resend = new Resend(resendKey);

  const html = render(Newsletter({
    items,
    date,
    demos,
    userId,
    editionId
  }));

  const { data, error } = await resend.emails.send({
    from: 'AI Newsletter <newsletter@yourdomain.com>',
    to: recipientEmail,
    subject: `AI News Digest - ${date}`,
    html
  });

  if (error) {
    throw new Error(`Failed to send email: ${error.message}`);
  }

  return data;
}

export async function sendWeeklyDigest(
  resendKey: string,
  recipientEmail: string,
  digestData: {
    topStories: any[];
    trendingTopics: [string, number][];
    demosThisWeek: any[];
  }
) {
  const resend = new Resend(resendKey);

  // TODO: Create a WeeklyDigest template
  const html = `
    <html>
      <body>
        <h1>Weekly AI News Digest</h1>
        <h2>Top Stories This Week</h2>
        <ul>
          ${digestData.topStories.map(story => `<li>${story.title}</li>`).join('')}
        </ul>
        <h2>Trending Topics</h2>
        <ul>
          ${digestData.trendingTopics.map(([topic, count]) => `<li>${topic}: ${count} mentions</li>`).join('')}
        </ul>
        <h2>Code Demos This Week</h2>
        <p>${digestData.demosThisWeek.length} demos generated</p>
      </body>
    </html>
  `;

  const { data, error } = await resend.emails.send({
    from: 'AI Newsletter <newsletter@yourdomain.com>',
    to: recipientEmail,
    subject: 'Weekly AI News Digest',
    html
  });

  if (error) {
    throw new Error(`Failed to send weekly digest: ${error.message}`);
  }

  return data;
}
