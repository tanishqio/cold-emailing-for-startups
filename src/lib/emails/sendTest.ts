import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { testSubject } from "@/lib/emails/testSubject";

// TEST SENDS ONLY. This tool never emails a founder.
// Every message goes to TEST_RECIPIENT from .env (the user's own address), with the subject
// prefixed "[TEST → founder name]". There is deliberately no "to" parameter anywhere here.

type TestEmail = { founderName: string; subject: string; body: string };

function testRecipient(): string | null {
  return process.env.TEST_RECIPIENT?.trim() || null;
}

export function isSmtpConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && testRecipient());
}

function message(email: TestEmail) {
  const to = testRecipient() ?? "me@example.com";
  return {
    from: process.env.SMTP_USER || to,
    to,
    subject: testSubject(email.founderName, email.subject),
    text: email.body,
  };
}

// Sends the test with nodemailer over SMTP (e.g. Gmail with an app password).
export async function sendTest(email: TestEmail): Promise<{ messageId: string; recipient: string }> {
  const recipient = testRecipient();
  if (!isSmtpConfigured() || !recipient) throw new Error("SMTP is not configured.");

  const port = Number(process.env.SMTP_PORT) || 587;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const info = await transport.sendMail({ ...message(email), to: recipient });
  return { messageId: info.messageId, recipient };
}

// The same message as an .eml file, for when SMTP is not set up. Opens in any mail app.
export async function buildEml(email: TestEmail): Promise<Buffer> {
  return new MailComposer(message(email)).compile().build();
}
