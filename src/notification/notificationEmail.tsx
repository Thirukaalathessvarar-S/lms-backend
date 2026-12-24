import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components';

const bodyStyle = { backgroundColor: '#f4f4f5', fontFamily: 'sans-serif' };
const containerStyle = {
  backgroundColor: '#ffffff',
  margin: '24px auto',
  maxWidth: '520px',
  padding: '24px',
};
const buttonStyle = {
  backgroundColor: '#18181b',
  color: '#ffffff',
  padding: '12px 20px',
};

type NotificationEmailProps = {
  title: string;
  body: string;
  url: string;
};

export function NotificationEmail({
  title,
  body,
  url,
}: NotificationEmailProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{body}</Preview>
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Heading as="h2">{title}</Heading>
          <Text>{body}</Text>
          <Button href={url} style={buttonStyle}>
            Open
          </Button>
        </Container>
      </Body>
    </Html>
  );
}
