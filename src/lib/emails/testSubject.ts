// Every test email's subject starts with this, so it can never be mistaken for a real send.
export function testSubject(founderName: string, subject: string): string {
  return `[TEST → ${founderName}] ${subject}`;
}
