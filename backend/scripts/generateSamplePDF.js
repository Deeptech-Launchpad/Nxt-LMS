const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

function generateSamplePDF() {
  const uploadDir = path.join(__dirname, '../uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const filePath = path.join(uploadDir, 'sample.pdf');
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 50 });
  const stream = fs.createWriteStream(filePath);
  
  doc.pipe(stream);

  // Background
  doc.rect(0, 0, doc.page.width, doc.page.height).fill('#f8fafc');

  // Header Box
  doc.rect(50, 50, doc.page.width - 100, 80).fill('#1e40af');
  
  // Title text
  doc.font('Helvetica-Bold').fontSize(36).fillColor('#ffffff').text(
    'JavaScript Fundamentals', 50, 70, { align: 'center', width: doc.page.width - 100 }
  );

  // Body content
  doc.font('Helvetica-Bold').fontSize(24).fillColor('#1e293b').text(
    'Welcome to Your Learning Journey!', 50, 180, { align: 'left' }
  );
  
  doc.font('Helvetica').fontSize(16).fillColor('#475569').text(
    'This is a sample training document automatically generated for your LMS platform test.', 50, 220, { align: 'left' }
  );

  doc.font('Helvetica').fontSize(14).fillColor('#64748b').text(
    'Course Outline:\n\n1. Introduction to ES6+\n2. Variables and Data Types\n3. Functions and Scope\n4. Asynchronous Programming (Promises & Async/Await)\n5. DOM Manipulation\n6. Real-world Project Example', 50, 270, { align: 'left', lineGap: 10 }
  );

  // Footer Box
  doc.rect(0, doc.page.height - 40, doc.page.width, 40).fill('#0f172a');
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#ffffff').text(
    'LMS Training Corporation © 2026', 0, doc.page.height - 25, { align: 'center' }
  );

  doc.end();

  stream.on('finish', () => {
    console.log(`✅ Success! Sample PDF created at: ${filePath}`);
    console.log('You can now refresh the browser to view it.');
  });
}

generateSamplePDF();
