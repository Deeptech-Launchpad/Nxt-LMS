const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

/**
 * Generates a short human-readable Certificate ID like "ALT-2026-0042"
 */
function generateShortId(uuid) {
  const year = new Date().getFullYear();
  const suffix = uuid.replace(/-/g, '').slice(0, 6).toUpperCase();
  return `ALT-${year}-${suffix}`;
}

async function generateCertificate({ userName, batchName, completionDate }) {
  const certDir = path.join(__dirname, '../../', process.env.CERT_DIR || 'certificates');
  if (!fs.existsSync(certDir)) fs.mkdirSync(certDir, { recursive: true });

  const certUuid = uuidv4();
  const shortId = generateShortId(certUuid);
  const fileName = `cert_${certUuid}.pdf`;
  const filePath = path.join(certDir, fileName);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const W = doc.page.width;   // 841.89
    const H = doc.page.height;  // 595.28
    const mx = W / 2;

    /* ═══════════════════════════════════════
       BACKGROUND — warm cream like Zoho
    ═══════════════════════════════════════ */
    doc.rect(0, 0, W, H).fill('#FDF8EE');

    /* ═══════════════════════════════════════
       OUTER DECORATIVE BORDER
    ═══════════════════════════════════════ */
    // Thin outer gold frame
    doc.rect(14, 14, W - 28, H - 28).lineWidth(1).strokeColor('#C8A84B').stroke();
    // Thicker outer line
    doc.rect(20, 20, W - 40, H - 40).lineWidth(2.5).strokeColor('#C8A84B').stroke();
    // Inner thin line
    doc.rect(28, 28, W - 56, H - 56).lineWidth(0.5).strokeColor('#C8A84B').stroke();

    /* ═══════════════════════════════════════
       SIDE ORNAMENTAL PANELS (gold arabesque)
    ═══════════════════════════════════════ */
    // Simulate ornamental left side: stacked diamond/lozenge shapes
    const drawOrnament = (cx, cy, scale = 1) => {
      for (let r = 0; r < 3; r++) {
        const size = (20 - r * 5) * scale;
        doc.save();
        doc.translate(cx, cy);
        doc.rotate(45);
        doc.rect(-size / 2, -size / 2, size, size)
           .lineWidth(0.5).strokeColor('#C8A84B').stroke();
        doc.restore();
      }
    };

    // Left column ornaments
    for (let y = 80; y < H - 60; y += 60) drawOrnament(50, y);
    // Right column ornaments
    for (let y = 80; y < H - 60; y += 60) drawOrnament(W - 50, y);

    // Corner flourishes (circles)
    const cornerR = 10;
    [
      [36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]
    ].forEach(([cx, cy]) => {
      doc.circle(cx, cy, cornerR).lineWidth(1).strokeColor('#C8A84B').stroke();
      doc.circle(cx, cy, cornerR - 4).lineWidth(0.5).strokeColor('#C8A84B').stroke();
    });

    /* ═══════════════════════════════════════
       TOP LOGO AREA — brand icon
    ═══════════════════════════════════════ */
    // Draw simple abstract logo squares (mimicking Zoho colored squares)
    const logoY = 52;
    const colors = ['#E84B3A', '#F9A825', '#4CAF50', '#1565C0'];
    const boxSize = 14;
    colors.forEach((color, i) => {
      doc.roundedRect(mx - 33 + i * 17, logoY, boxSize, boxSize, 2).fill(color);
    });
    doc.font('Helvetica').fontSize(8).fillColor('#555555')
       .text('A L T I U S N X T', mx - 28, logoY + 18, { width: 58, align: 'center', characterSpacing: 1 });

    /* ═══════════════════════════════════════
       MAIN HEADING — "CERTIFICATE"
    ═══════════════════════════════════════ */
    doc.font('Helvetica-Bold').fontSize(44).fillColor('#1A1A1A')
       .text('CERTIFICATE', 60, 102, { width: W - 120, align: 'center', characterSpacing: 3 });

    doc.font('Helvetica-Bold').fontSize(16).fillColor('#1A1A1A')
       .text('OF EXCELLENCE', 60, 154, { width: W - 120, align: 'center', characterSpacing: 4 });

    /* ═══════════════════════════════════════
       ORNAMENTAL DIVIDER (arrow style)
    ═══════════════════════════════════════ */
    const drawArrowDivider = (y) => {
      doc.moveTo(mx - 160, y).lineTo(mx - 10, y).lineWidth(0.75).strokeColor('#C8A84B').stroke();
      doc.moveTo(mx + 10, y).lineTo(mx + 160, y).lineWidth(0.75).strokeColor('#C8A84B').stroke();
      // Center diamond
      doc.save();
      doc.translate(mx, y);
      doc.rotate(45);
      doc.rect(-4, -4, 8, 8).fill('#C8A84B');
      doc.restore();
      // Arrow heads on lines
      doc.moveTo(mx - 10, y - 3).lineTo(mx - 3, y).lineTo(mx - 10, y + 3).lineWidth(0.75).strokeColor('#C8A84B').stroke();
      doc.moveTo(mx + 10, y - 3).lineTo(mx + 3, y).lineTo(mx + 10, y + 3).lineWidth(0.75).strokeColor('#C8A84B').stroke();
    };

    /* ═══════════════════════════════════════
       BODY TEXT
    ═══════════════════════════════════════ */
    doc.font('Helvetica').fontSize(12).fillColor('#555555')
       .text('This is to certify that', 60, 183, { width: W - 120, align: 'center' });

    /* Recipient Name */
    doc.font('Helvetica-Bold').fontSize(26).fillColor('#1A1A1A')
       .text(userName, 60, 205, { width: W - 120, align: 'center' });

    /* Arrow divider */
    drawArrowDivider(245);

    doc.font('Helvetica').fontSize(11).fillColor('#444444')
       .text('has successfully completed the training and certification on', 60, 258, { width: W - 120, align: 'center' });

    doc.font('Helvetica-Bold').fontSize(13).fillColor('#1A1A1A')
       .text(batchName, 60, 280, { width: W - 120, align: 'center' });

    doc.font('Helvetica').fontSize(11).fillColor('#444444')
       .text('and has demonstrated the required skills and knowledge.', 60, 302, { width: W - 120, align: 'center' });

    /* Decorative stars */
    const starY = 325;
    doc.font('Helvetica').fontSize(18).fillColor('#C8A84B')
       .text('\u2605\u2605\u2605', mx - 30, starY, { width: 60, align: 'center' });

    /* ═══════════════════════════════════════
       FOOTER SECTION
    ═══════════════════════════════════════ */
    const footerY = 368;

    // LEFT — certificate info
    const formattedDate = new Date(completionDate).toLocaleDateString('en-GB', {
      day: '2-digit', month: '2-digit', year: 'numeric'
    });
    doc.font('Helvetica').fontSize(9).fillColor('#333333')
       .text('Certificate ID: ', 70, footerY, { continued: true })
       .font('Helvetica-Bold').text(shortId);
    doc.font('Helvetica').fontSize(9).fillColor('#333333')
       .text(`Date: ${formattedDate}`, 70, footerY + 16);
    doc.font('Helvetica').fontSize(9).fillColor('#333333')
       .text('Validity: 2 years', 70, footerY + 32);

    // CENTER — signature block
    // Simulated cursive-style signature using styled text
    doc.font('Helvetica-Oblique').fontSize(18).fillColor('#333333')
       .text('AltiusNXT', mx - 60, footerY + 2, { width: 120, align: 'center' });
    doc.moveTo(mx - 80, footerY + 26).lineTo(mx + 80, footerY + 26).lineWidth(0.5).strokeColor('#999999').stroke();
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#1A1A1A')
       .text('HR Director', mx - 80, footerY + 30, { width: 160, align: 'center' });
    doc.font('Helvetica').fontSize(8).fillColor('#777777')
       .text('AltiusNXT Technologies', mx - 80, footerY + 44, { width: 160, align: 'center' });

    // RIGHT — Circular seal
    const sealX = W - 120;
    const sealY = footerY + 28;
    // Outer ring
    doc.circle(sealX, sealY, 34).lineWidth(1.5).strokeColor('#C8A84B').stroke();
    doc.circle(sealX, sealY, 28).lineWidth(0.5).strokeColor('#C8A84B').stroke();
    // Filled inner
    doc.circle(sealX, sealY, 24).fill('#1B2A5E');
    // Seal text
    doc.font('Helvetica-Bold').fontSize(7).fillColor('#FFFFFF')
       .text('ALTIUSNXT', sealX - 18, sealY - 10, { width: 36, align: 'center', characterSpacing: 0.3 });
    doc.font('Helvetica').fontSize(5.5).fillColor('#C8A84B')
       .text('CERTIFIED', sealX - 18, sealY - 1, { width: 36, align: 'center', characterSpacing: 1 });
    doc.font('Helvetica').fontSize(5).fillColor('#FFFFFF')
       .text('EXCELLENCE', sealX - 18, sealY + 7, { width: 36, align: 'center', characterSpacing: 0.5 });

    /* ═══════════════════════════════════════
       BOTTOM ORNAMENT
    ═══════════════════════════════════════ */
    doc.font('Helvetica').fontSize(14).fillColor('#C8A84B')
       .text('\u2766', mx - 10, H - 38, { width: 20, align: 'center' });

    doc.end();

    stream.on('finish', () => resolve({ certUuid, shortId, fileName, filePath }));
    stream.on('error', reject);
  });
}

module.exports = { generateCertificate };
