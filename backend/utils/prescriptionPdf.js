const PDFDocument = require('pdfkit');
const crypto = require('crypto');

const safeText = (value, fallback = 'N/A') => {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
};

const getVerificationCode = (prescriptionId, issuedAt) => {
  const secret = process.env.PRESCRIPTION_VERIFICATION_SECRET || process.env.JWT_SECRET || 'change-me';
  const payload = `${prescriptionId}|${issuedAt}`;
  return crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex')
    .slice(0, 10)
    .toUpperCase();
};

const parseDataUriImage = (value) => {
  if (!value || typeof value !== 'string') return null;
  const match = value.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
  if (!match) return null;
  try {
    return Buffer.from(match[1], 'base64');
  } catch (error) {
    return null;
  }
};

const HEADER_HEIGHT = 80;
const FOOTER_HEIGHT = 60;
const PAGE_WIDTH = 595; // A4 width in points
const PAGE_HEIGHT = 842; // A4 height in points

const drawHeader = (doc, sealImage, hospitalName, prescriptionId, verificationCode) => {
  try {
    // Draw top border
    doc.strokeColor('#0066cc').lineWidth(2);
    doc.moveTo(40, 30).lineTo(PAGE_WIDTH - 40, 30).stroke();
    
    // Hospital Seal (top-left)
    if (sealImage) {
      try {
        doc.image(sealImage, 50, 35, { fit: [60, 60] });
      } catch (e) {
        doc.fontSize(8).text('Hospital Seal', 50, 35);
      }
    } else {
      doc.fontSize(8).fillColor('#999').text('Hospital Seal', 50, 45);
      doc.fillColor('#000');
    }

    // Hospital Name & Details (center)
    doc.fillColor('#0066cc').fontSize(14).font('Helvetica-Bold');
    doc.text(safeText(hospitalName, 'SMART HEALTHCARE SYSTEM'), {
      align: 'center',
      width: 350,
      x: 145
    });
    
    doc.fillColor('#666').fontSize(9).font('Helvetica');
    doc.text('Digital Prescription System', { align: 'center', width: 350, x: 145 });
    doc.text('Verified Healthcare Document', { align: 'center', width: 350, x: 145 });

    // Verification Code (top-right)
    doc.fillColor('#000').fontSize(7).font('Helvetica');
    doc.text(`Rx ID: ${safeText(prescriptionId)}`, PAGE_WIDTH - 180, 40);
    doc.text(`Issued: ${new Date().toLocaleDateString()}`, PAGE_WIDTH - 180, 55);
    if (verificationCode) {
      doc.text(`Verify: ${verificationCode}`, PAGE_WIDTH - 180, 67);
    }
    
    doc.fillColor('#0066cc').fontSize(7).text('Prescription Document', PAGE_WIDTH - 180, 70);
  } catch (error) {
    console.error('Error drawing header:', error);
  }
};

const drawFooter = (doc, pageNum) => {
  try {
    // Draw bottom border
    doc.strokeColor('#0066cc').lineWidth(2);
    doc.moveTo(40, PAGE_HEIGHT - 35).lineTo(PAGE_WIDTH - 40, PAGE_HEIGHT - 35).stroke();

    // Footer text
    doc.fillColor('#666').fontSize(8).font('Helvetica');
    doc.text(
      'This is a digitally verified prescription. Not for resale. Keep this document secure.',
      40,
      PAGE_HEIGHT - 30,
      { width: PAGE_WIDTH - 80, align: 'center' }
    );

    // Page number
    doc.fontSize(7).text(`Page ${pageNum}`, PAGE_WIDTH - 60, PAGE_HEIGHT - 12);

    // Timestamp
    doc.text(
      `Generated: ${new Date().toLocaleString()}`,
      40,
      PAGE_HEIGHT - 12
    );
  } catch (error) {
    console.error('Error drawing footer:', error);
  }
};

const generatePrescriptionPdfBuffer = (prescription, options = {}) =>
  new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({ 
        size: 'A4', 
        margin: 40,
        bufferPages: true
      });
      const chunks = [];

      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const createdDateObj = prescription.createdAt ? new Date(prescription.createdAt) : new Date();
      const createdDate = createdDateObj.toLocaleString();

      const patientName = safeText(
        `${prescription.patientId?.userId?.firstName || ''} ${prescription.patientId?.userId?.lastName || ''}`.trim()
      );

      const doctorName = safeText(
        prescription.doctorNameSnapshot ||
        `${prescription.doctorId?.userId?.firstName || ''} ${prescription.doctorId?.userId?.lastName || ''}`.trim()
      );

      const prescriptionId = safeText(prescription.prescriptionId || prescription._id);
      const verificationCode = getVerificationCode(prescriptionId, createdDateObj.toISOString());
      const medicines = Array.isArray(prescription.medications) ? prescription.medications : [];
      const signatureImage = parseDataUriImage(
        prescription.doctorSignature || options.doctorSignature
      );
      const sealImage = parseDataUriImage(
        prescription.doctorStampImage ||
        prescription.doctorSealImage ||
        options.doctorStampImage ||
        options.doctorSealImage
      );
      const patientImageBuf = parseDataUriImage(prescription.patientImage || options.patientImage);

      // ===== PAGE 1: HEADER & PATIENT INFO =====
      drawHeader(doc, sealImage, prescription.hospital, prescriptionId, verificationCode);
      doc.y = HEADER_HEIGHT;

      // Main Title
      doc.fillColor('#000').fontSize(18).font('Helvetica-Bold').text('DIGITAL PRESCRIPTION', {
        align: 'center'
      });
      doc.moveDown(0.3);

      // Horizontal line
      doc.strokeColor('#ddd').lineWidth(1);
      doc.moveTo(40, doc.y).lineTo(PAGE_WIDTH - 40, doc.y).stroke();
      doc.moveDown(0.5);

      // ===== PRESCRIPTION DETAILS SECTION =====
      doc.fillColor('#0066cc').fontSize(11).font('Helvetica-Bold').text('PRESCRIPTION DETAILS', { 
        underline: true 
      });
      doc.moveDown(0.2);

      // 2-column layout for prescription info
      const col1X = 50;
      const col2X = 320;
      let currentY = doc.y;

      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
      doc.text('Prescription ID:', col1X, currentY);
      doc.fillColor('#000').font('Helvetica').text(prescriptionId, col1X + 100, currentY);

      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
      doc.text('Date Issued:', col2X, currentY);
      doc.fillColor('#000').font('Helvetica').text(createdDate, col2X + 100, currentY);

      currentY += 25;
      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
      doc.text('Verification Code:', col1X, currentY);
      doc.fillColor('#000').font('Helvetica').text(verificationCode, col1X + 120, currentY);

      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
      doc.text('Status:', col2X, currentY);
      doc.fillColor('#008000').font('Helvetica').text('Verified and Active', col2X + 100, currentY);

      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
      doc.text('Rx Version:', col2X, currentY);
      doc.fillColor('#000').font('Helvetica').text('2.0 (Digital)', col2X + 100, currentY);

      doc.moveDown(1.2);

      // ===== DOCTOR SECTION =====
      doc.fillColor('#0066cc').fontSize(11).font('Helvetica-Bold').text('PRESCRIBING PHYSICIAN', { 
        underline: true 
      });
      doc.moveDown(0.2);

      currentY = doc.y;

      // Doctor Info Box
      doc.strokeColor('#0066cc').lineWidth(1).rect(col1X, currentY - 5, PAGE_WIDTH - 2 * col1X, 70).stroke();
      
      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
      doc.text('Dr. ' + doctorName, col1X + 10, currentY);
      
      doc.fillColor('#000').fontSize(8).font('Helvetica');
      doc.text(`License: ${safeText(prescription.doctorLicenseNumber)}`, col1X + 10, currentY + 18);
      doc.text(`Specialization: ${safeText(prescription.doctorSpecialization || 'General Practitioner')}`, 
        col1X + 10, currentY + 32);
      doc.text(`Contact: ${safeText(prescription.doctorContact || 'N/A')}`, col1X + 10, currentY + 46);
      doc.text(`Registration: ${safeText(prescription.doctorRegistration || 'N/A')}`, col1X + 10, currentY + 60);

      doc.moveDown(2.5);

      // ===== PATIENT SECTION =====
      doc.fillColor('#0066cc').fontSize(11).font('Helvetica-Bold').text('PATIENT INFORMATION', { 
        underline: true 
      });
      doc.moveDown(0.2);

      currentY = doc.y;

      // Patient Info Box
      doc.strokeColor('#0066cc').lineWidth(1).rect(col1X, currentY - 5, PAGE_WIDTH - 2 * col1X, 70).stroke();
      
      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
      doc.text(patientName, col1X + 10, currentY);
      
      if (patientImageBuf) {
        try {
          doc.image(patientImageBuf, PAGE_WIDTH - 120, currentY, { fit: [100, 70] });
        } catch (err) {
          console.error('Patient image error:', err);
        }
      }

      doc.fillColor('#000').fontSize(8).font('Helvetica');
      doc.text(`Age: ${safeText(prescription.patientAge || 'N/A')} | Gender: ${safeText(prescription.patientGender || 'N/A')}`, 
        col1X + 10, currentY + 18);
      doc.text(`Patient ID: ${safeText(prescription.patientId?._id)}`, col1X + 10, currentY + 32);
      doc.text(`Blood Group: ${safeText(prescription.bloodGroup || 'N/A')}`, col1X + 10, currentY + 46);
      doc.text(`Allergies: ${safeText(prescription.allergies || 'None reported')}`, col1X + 10, currentY + 60);

      doc.moveDown(2.5);

      // ===== CLINICAL NOTES =====
      doc.fillColor('#0066cc').fontSize(11).font('Helvetica-Bold').text('CLINICAL INFORMATION', { 
        underline: true 
      });
      doc.moveDown(0.2);

      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold').text('Diagnosis:');
      doc.fillColor('#000').fontSize(9).font('Helvetica');
      doc.text(safeText(prescription.diagnosis, 'Not specified'), { width: PAGE_WIDTH - 100 });
      doc.moveDown(0.3);

      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold').text('Additional Notes:');
      doc.fillColor('#000').fontSize(9).font('Helvetica');
      doc.text(safeText(prescription.notes || prescription.additionalInstructions || 'None'), { 
        width: PAGE_WIDTH - 100 
      });
      doc.moveDown(0.5);

      // ===== MEDICATIONS =====
      doc.fillColor('#0066cc').fontSize(11).font('Helvetica-Bold').text('PRESCRIBED MEDICATIONS', { 
        underline: true 
      });
      doc.moveDown(0.3);

      if (medicines.length === 0) {
        doc.fontSize(9).fillColor('#666').text('No medications prescribed');
      } else {
        const tableWidth = PAGE_WIDTH - 2 * col1X;
        const tableBottomLimit = PAGE_HEIGHT - FOOTER_HEIGHT - 90;
        const columns = {
          number: { x: col1X + 5, width: 16 },
          name: { x: col1X + 25, width: 150 },
          dosage: { x: col1X + 185, width: 80 },
          frequency: { x: col1X + 275, width: 80 },
          duration: { x: col1X + 365, width: 80 }
        };

        // Table Header
        currentY = doc.y;
        doc.fillColor('#f0f0f0').rect(col1X, currentY, tableWidth, 20).fill();
        
        doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
        doc.text('#', columns.number.x, currentY + 5);
        doc.text('Medicine Name', columns.name.x, currentY + 5);
        doc.text('Dosage', columns.dosage.x, currentY + 5);
        doc.text('Frequency', columns.frequency.x, currentY + 5);
        doc.text('Duration', columns.duration.x, currentY + 5);

        doc.y = currentY + 22;

        // Table Rows
        medicines.forEach((medicine, index) => {
          currentY = doc.y;

          const instructions = safeText(medicine.instructions, '');
          const instructionsHeight = instructions
            ? doc.heightOfString(`Instructions: ${instructions}`, { width: tableWidth - 40, align: 'left' })
            : 0;
          const rowHeight = Math.max(34, 18 + instructionsHeight + 8);

          if (currentY + rowHeight > tableBottomLimit) {
            doc.addPage();
            drawHeader(doc, sealImage, prescription.hospital, prescriptionId, verificationCode);
            doc.y = HEADER_HEIGHT;
            doc.fillColor('#0066cc').fontSize(11).font('Helvetica-Bold').text('PRESCRIBED MEDICATIONS (Continued)', {
              underline: true
            });
            doc.moveDown(0.3);
            currentY = doc.y;
            doc.fillColor('#f0f0f0').rect(col1X, currentY, tableWidth, 20).fill();
            doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
            doc.text('#', columns.number.x, currentY + 5);
            doc.text('Medicine Name', columns.name.x, currentY + 5);
            doc.text('Dosage', columns.dosage.x, currentY + 5);
            doc.text('Frequency', columns.frequency.x, currentY + 5);
            doc.text('Duration', columns.duration.x, currentY + 5);
            currentY += 22;
          }

          if (index % 2 === 0) {
            doc.fillColor('#f9f9f9').rect(col1X, currentY, tableWidth, rowHeight).fill();
          }

          doc.fillColor('#000').fontSize(9).font('Helvetica');
          doc.text(`${index + 1}`, columns.number.x, currentY + 6, { width: columns.number.width });
          doc.text(safeText(medicine.medicineName), columns.name.x, currentY + 6, { width: columns.name.width });
          doc.text(safeText(medicine.dosage), columns.dosage.x, currentY + 6, { width: columns.dosage.width });
          doc.text(safeText(medicine.frequency), columns.frequency.x, currentY + 6, { width: columns.frequency.width });
          doc.text(safeText(medicine.duration), columns.duration.x, currentY + 6, { width: columns.duration.width });

          if (instructions) {
            doc.fillColor('#444').fontSize(8);
            doc.text(`Instructions: ${instructions}`, col1X + 25, currentY + 20, { width: tableWidth - 40 });
          }

          doc.y = currentY + rowHeight + 3;
        });
      }

      doc.moveDown(0.5);

      // ===== SIGNATURES =====
      const requiredSignatureHeight = 330;
      if (doc.y + requiredSignatureHeight > PAGE_HEIGHT - FOOTER_HEIGHT) {
        doc.addPage();
        drawHeader(doc, sealImage, prescription.hospital, prescriptionId, verificationCode);
        doc.y = HEADER_HEIGHT;
      }

      doc.fillColor('#0066cc').fontSize(14).font('Helvetica-Bold').text('SIGNATURES & SEALS', {
        align: 'center'
      });
      doc.moveDown(0.5);

      // Signature Section
      doc.moveDown(1);
      doc.fillColor('#333').fontSize(11).font('Helvetica-Bold').text('AUTHORIZED SIGNATURES & SEALS', {
        underline: true
      });
      doc.moveDown(0.5);

      currentY = doc.y;
      const sigMargin = 60;
      const sigWidth = (PAGE_WIDTH - sigMargin * 2) / 3;

      // Doctor Signature
      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold').text('Doctor Signature', sigMargin, currentY);
      doc.strokeColor('#ddd').rect(sigMargin, currentY + 20, sigWidth - 20, 100).stroke();
      
      if (signatureImage) {
        try {
          doc.image(signatureImage, sigMargin + 5, currentY + 25, { fit: [sigWidth - 30, 90] });
        } catch (err) {
          doc.fillColor('#999').fontSize(8).text('[Signature Not Available]', sigMargin + 5, currentY + 55);
        }
      } else {
        doc.fillColor('#999').fontSize(8).text('[Signature Not Available]', sigMargin + 5, currentY + 55);
      }

      const doctorSealX = sigMargin + sigWidth;
      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold').text('Doctor Seal', doctorSealX, currentY);
      doc.strokeColor('#ddd').rect(doctorSealX, currentY + 20, sigWidth - 20, 100).stroke();
      
      if (sealImage) {
        try {
          doc.image(sealImage, doctorSealX + 5, currentY + 25, { fit: [sigWidth - 30, 90] });
        } catch (err) {
          doc.fillColor('#999').fontSize(8).text('[Seal Not Available]', doctorSealX + 5, currentY + 55);
        }
      } else {
        doc.fillColor('#999').fontSize(8).text('[Seal Not Available]', doctorSealX + 5, currentY + 55);
      }

      const stampX = sigMargin + sigWidth * 2;
      doc.fillColor('#333').fontSize(9).font('Helvetica-Bold').text('Hospital Stamp', stampX, currentY);
      doc.strokeColor('#ddd').rect(stampX, currentY + 20, sigWidth - 20, 100).stroke();
      
      if (sealImage) {
        try {
          doc.image(sealImage, stampX + 5, currentY + 25, { fit: [sigWidth - 30, 90] });
        } catch (err) {
          doc.fillColor('#999').fontSize(8).text('[Stamp Not Available]', stampX + 5, currentY + 55);
        }
      } else {
        doc.fillColor('#999').fontSize(8).text('[Stamp Not Available]', stampX + 5, currentY + 55);
      }

      doc.moveDown(6.5);

      // Verification Details
      doc.fillColor('#0066cc').fontSize(10).font('Helvetica-Bold').text('DOCUMENT DETAILS', {
        underline: true
      });
      doc.moveDown(0.3);

      doc.fillColor('#000').fontSize(8).font('Helvetica');
      doc.text(`Prescription ID: ${prescriptionId}`, { width: PAGE_WIDTH - 80 });
      doc.text(`Doctor License: ${safeText(prescription.doctorLicenseNumber)}`, { width: PAGE_WIDTH - 80 });
      doc.text(`Issue Date: ${createdDate}`, { width: PAGE_WIDTH - 80 });
      doc.text(`Verification Code: ${verificationCode}`, { width: PAGE_WIDTH - 80 });
      doc.text('Document Status: Active', { width: PAGE_WIDTH - 80 });
      doc.moveDown(0.3);
      
      doc.fillColor('#666').fontSize(7).text(
        'This prescription is digitally signed. Keep this document secure and share only with authorized parties.',
        { width: PAGE_WIDTH - 80 }
      );

      // Draw footers on all pages
      const pages = doc.bufferedPageRange().count;
      for (let i = 0; i < pages; i++) {
        doc.switchToPage(i);
        drawFooter(doc, i + 1);
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });

module.exports = {
  generatePrescriptionPdfBuffer
};
