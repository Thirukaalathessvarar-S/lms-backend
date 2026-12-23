import PDFDocument from 'pdfkit';
import { Certificate } from '../entity/certificate.entity.js';

const DARK_TEXT = '#222222';
const LIGHT_TEXT = '#666666';
const TEXT_TOP = 130;

export function buildCertificatePdf(
  certificate: Certificate,
  verifyLink: string,
): Promise<Buffer> {
  const pdf = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 60 });
  const pdfBuffer = collectPdf(pdf);
  const issueDate = certificate.issuedAt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  pdf.rect(30, 30, pdf.page.width - 60, pdf.page.height - 60).stroke();
  pdf.y = TEXT_TOP;
  writeLine(pdf, 'Certificate of Completion', 34, DARK_TEXT);
  writeLine(pdf, 'This certifies that', 14, LIGHT_TEXT);
  writeLine(pdf, certificate.studentName, 28, DARK_TEXT);
  writeLine(pdf, 'has completed the course', 14, LIGHT_TEXT);
  writeLine(pdf, certificate.courseTitle, 22, DARK_TEXT);
  writeLine(pdf, `Teacher: ${certificate.teacherName}`, 14, DARK_TEXT);
  writeLine(pdf, `Issued on ${issueDate}`, 14, DARK_TEXT);
  writeLine(pdf, `Code: ${certificate.certificateCode}`, 10, LIGHT_TEXT);
  writeLine(pdf, `Verify at ${verifyLink}`, 10, LIGHT_TEXT);
  pdf.end();

  return pdfBuffer;
}

function collectPdf(pdf: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    pdf.on('data', (chunk: Buffer) => chunks.push(chunk));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);
  });
}

function writeLine(
  pdf: PDFKit.PDFDocument,
  text: string,
  fontSize: number,
  color: string,
): void {
  pdf.fontSize(fontSize).fillColor(color).text(text, { align: 'center' });
  pdf.moveDown(0.6);
}
