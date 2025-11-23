import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Heading,
  Text,
  Link,
  Code,
  Hr
} from '@react-email/components';
import * as React from 'react';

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

interface NewsletterProps {
  items: NewsletterItem[];
  date: string;
  demos?: DemoProps[];
  userId?: string;
  editionId?: string;
}

function Demo({ title, description, code, language }: DemoProps) {
  return (
    <Section style={demoSection}>
      <Heading as="h3" style={h3}>💻 {title}</Heading>
      <Text style={text}>{description}</Text>
      <div style={codeContainer}>
        <Code style={codeBlock}>{code}</Code>
      </div>
      <Text style={caption}>Language: {language}</Text>
    </Section>
  );
}

export default function Newsletter({ items, date, demos = [], userId, editionId }: NewsletterProps) {
  return (
    <Html>
      <Head />
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>AI News Digest - {date}</Heading>

          {items.map((item, i) => (
            <Section key={i} style={section}>
              <Heading as="h2" style={h2}>
                {item.title}
              </Heading>
              <Text style={text}>{item.summary}</Text>
              <div>
                {item.tags.map(tag => (
                  <Code key={tag} style={tagStyle}>{tag}</Code>
                ))}
              </div>
              <Link href={item.url} style={link}>Read more →</Link>
              <Hr style={hr} />
            </Section>
          ))}

          {demos.length > 0 && (
            <>
              <Hr style={hr} />
              <Heading as="h2" style={h2}>🚀 Today's Code Demos</Heading>
              {demos.map((demo, i) => (
                <Demo key={i} {...demo} />
              ))}
            </>
          )}

          {userId && editionId && (
            <img
              src={`https://your-worker.com/track/open/${userId}/${editionId}`}
              width="1"
              height="1"
              alt=""
              style={{ display: 'none' }}
            />
          )}

          <Text style={footer}>
            <Link href="https://news.smol.ai">Original content from news.smol.ai</Link>
            {' · '}
            <Link href="https://your-domain.com/unsubscribe">Unsubscribe</Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const main = {
  backgroundColor: '#f6f8fa',
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif'
};

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px',
  maxWidth: '600px'
};

const h1 = {
  color: '#1a1a1a',
  fontSize: '24px',
  fontWeight: 'bold',
  margin: '20px 0'
};

const h2 = {
  color: '#2a2a2a',
  fontSize: '18px',
  fontWeight: 'bold',
  margin: '16px 0 8px'
};

const h3 = {
  color: '#2a2a2a',
  fontSize: '16px',
  fontWeight: 'bold',
  margin: '12px 0 8px'
};

const text = {
  color: '#4a4a4a',
  fontSize: '14px',
  lineHeight: '1.6',
  margin: '8px 0'
};

const tagStyle = {
  backgroundColor: '#f0f0f0',
  padding: '2px 6px',
  margin: '0 4px',
  borderRadius: '3px',
  fontSize: '12px'
};

const link = {
  color: '#0366d6',
  textDecoration: 'none'
};

const hr = {
  borderColor: '#e1e4e8',
  margin: '20px 0'
};

const footer = {
  color: '#6a737d',
  fontSize: '12px',
  textAlign: 'center' as const,
  marginTop: '40px'
};

const demoSection = {
  backgroundColor: '#f8f9fa',
  padding: '20px',
  borderRadius: '8px',
  marginTop: '20px'
};

const codeContainer = {
  backgroundColor: '#1e1e1e',
  padding: '16px',
  borderRadius: '4px',
  marginTop: '12px',
  overflowX: 'auto' as const
};

const codeBlock = {
  color: '#d4d4d4',
  fontFamily: 'Monaco, Courier New, monospace',
  fontSize: '12px',
  whiteSpace: 'pre' as const,
  display: 'block'
};

const caption = {
  color: '#6a737d',
  fontSize: '11px',
  marginTop: '8px'
};
