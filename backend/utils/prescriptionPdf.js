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

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const THEME_COLOR = '#0D9488'; // Teal

const drawHeader = (doc, prescriptionId, issuedDate) => {
  // Top Banner
  doc.rect(0, 0, PAGE_WIDTH, 15).fill(THEME_COLOR);

  // Logo Section
  doc.fillColor(THEME_COLOR).fontSize(48).font('Helvetica-Bold').text('Rx', 40, 40);

  doc.fillColor('#111827').fontSize(24).font('Helvetica-Bold').text('Smart Healthcare System', 120, 45);
  doc.fillColor(THEME_COLOR).fontSize(10).font('Helvetica-Bold').text('DIGITAL PRESCRIPTION RECORD', 120, 75);

  // Prescription ID Box
  doc.strokeColor('#E5E7EB').lineWidth(1);
  doc.rect(PAGE_WIDTH - 200, 40, 160, 60).stroke();

  doc.fillColor('#6B7280').fontSize(8).font('Helvetica-Bold').text('PRESCRIPTION ID', PAGE_WIDTH - 190, 50);
  doc.fillColor('#111827').fontSize(10).font('Helvetica-Bold').text(prescriptionId, PAGE_WIDTH - 190, 62);

  doc.fillColor('#6B7280').fontSize(8).font('Helvetica-Bold').text('DATE ISSUED', PAGE_WIDTH - 190, 78);
  doc.fillColor('#111827').fontSize(10).font('Helvetica').text(issuedDate, PAGE_WIDTH - 190, 90);

  // Divider
  doc.strokeColor(THEME_COLOR).lineWidth(2).moveTo(40, 120).lineTo(PAGE_WIDTH - 40, 120).stroke();
};

const drawFooter = (doc, pageNum) => {
  doc.fillColor('#9CA3AF').fontSize(8).font('Helvetica');
  doc.text(`Page ${pageNum}`, 0, PAGE_HEIGHT - 30, { align: 'center', width: PAGE_WIDTH });
};

const generatePrescriptionPdfBuffer = (prescription, options = {}) =>
  new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const createdDateObj = prescription.createdAt ? new Date(prescription.createdAt) : new Date();
      const issuedDate = createdDateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

      const patientName = safeText(`${prescription.patientId?.userId?.firstName || ''} ${prescription.patientId?.userId?.lastName || ''}`.trim());
      const doctorName = safeText(prescription.doctorNameSnapshot || `${prescription.doctorId?.userId?.firstName || ''} ${prescription.doctorId?.userId?.lastName || ''}`.trim());
      const prescriptionId = safeText(prescription.prescriptionId || 'PRX' + String(prescription._id).slice(-8).toUpperCase());

      drawHeader(doc, prescriptionId, issuedDate);

      let currentY = 140;

      // Doctor & Patient info cards
      doc.rect(40, currentY, 250, 80).fill('#F9FAFB');
      doc.fillColor(THEME_COLOR).fontSize(8).font('Helvetica-Bold').text('PRESCRIBING DOCTOR', 50, currentY + 10);
      doc.fillColor('#111827').fontSize(12).font('Helvetica-Bold').text('Dr. ' + doctorName, 50, currentY + 25);
      doc.fillColor('#6B7280').fontSize(9).font('Helvetica').text('Consulting Physician', 50, currentY + 42);
      doc.fillColor('#111827').fontSize(9).font('Helvetica-Bold').text(`License Number: ${safeText(prescription.doctorLicenseNumber)}`, 50, currentY + 58);

      doc.rect(PAGE_WIDTH - 290, currentY, 250, 80).fill('#F9FAFB');
      doc.fillColor(THEME_COLOR).fontSize(8).font('Helvetica-Bold').text('PATIENT INFORMATION', PAGE_WIDTH - 280, currentY + 10);
      doc.fillColor('#111827').fontSize(12).font('Helvetica-Bold').text(patientName, PAGE_WIDTH - 280, currentY + 25);
      doc.fillColor('#6B7280').fontSize(9).font('Helvetica').text(`Age: ${prescription.patientAge || 'N/A'} | Sex: ${prescription.patientGender || 'N/A'}`, PAGE_WIDTH - 280, currentY + 42);
      doc.fillColor('#6B7280').fontSize(9).font('Helvetica').text(`Blood Group: ${safeText(prescription.bloodGroup)}`, PAGE_WIDTH - 280, currentY + 58);

      const patientBuffer = parseDataUriImage(options.patientImage);
      if (patientBuffer) {
        doc.image(patientBuffer, PAGE_WIDTH - 80, currentY + 10, { fit: [60, 60] });
      }

      currentY += 100;

      // Clinical Details section
      doc.fillColor(THEME_COLOR).rect(40, currentY, PAGE_WIDTH - 80, 25).fill('#F9FAFB');
      doc.fillColor(THEME_COLOR).fontSize(10).font('Helvetica-Bold').text('CLINICAL DETAILS', 50, currentY + 8);

      currentY += 35;
      doc.fillColor('#111827').fontSize(9).font('Helvetica-Bold').text('Diagnosis: ', 40, currentY);
      doc.fillColor('#6B7280').font('Helvetica').text(safeText(prescription.diagnosis, 'Clinical evaluation pending or not specified.'), 90, currentY, { width: PAGE_WIDTH - 140 });

      currentY += 30;

      // Medications Table
      const medicines = prescription.medications || [];
      const tableTop = currentY;

      // Header
      doc.rect(40, tableTop, PAGE_WIDTH - 80, 25).fill(THEME_COLOR);
      doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
      doc.text('#', 50, tableTop + 8);
      doc.text('MEDICATION', 80, tableTop + 8);
      doc.text('DOSAGE', 300, tableTop + 8);
      doc.text('FREQUENCY', 400, tableTop + 8);
      doc.text('DURATION', 500, tableTop + 8);

      currentY = tableTop + 25;

      medicines.forEach((med, i) => {
        doc.fillColor(i % 2 === 0 ? '#FFFFFF' : '#F9FAFB').rect(40, currentY, PAGE_WIDTH - 80, 25).fill();
        doc.fillColor('#111827').fontSize(9).font('Helvetica');
        doc.text(String(i + 1), 50, currentY + 8);
        doc.text(safeText(med.medicineName), 80, currentY + 8);
        doc.text(safeText(med.dosage), 300, currentY + 8);
        doc.text(safeText(med.frequency || 'N/A'), 400, currentY + 8);
        doc.text(safeText(med.duration), 500, currentY + 8);
        currentY += 25;
      });

      currentY += 40;

      // Authentication Section
      doc.fillColor(THEME_COLOR).fontSize(10).font('Helvetica-Bold').text('AUTHENTICATION & APPROVAL', 40, currentY);
      doc.strokeColor(THEME_COLOR).lineWidth(1).moveTo(40, currentY + 15).lineTo(PAGE_WIDTH - 40, currentY + 15).stroke();

      currentY += 30;

      // Hospital Seal Box
      doc.strokeColor('#E5E7EB').dash(2, { space: 2 }).rect(50, currentY, 120, 80).stroke();

      const stampBuffer = parseDataUriImage(options.doctorStampImage);
      if (stampBuffer) {
        doc.image(stampBuffer, 55, currentY + 5, { fit: [110, 70], align: 'center', valign: 'center' });
      } else {
        doc.fillColor('#9CA3AF').fontSize(8).font('Helvetica-Bold').text('HOSPITAL SEAL', 70, currentY + 35);
      }

      // Digitally Verified Badge
      doc.undash().strokeColor(THEME_COLOR).lineWidth(3);
      doc.circle(290, currentY + 40, 35).stroke();
      doc.fillColor(THEME_COLOR).fontSize(7).font('Helvetica-Bold');
      doc.text('DIGITALLY', 270, currentY + 32, { align: 'center', width: 40 });
      doc.text('VERIFIED', 270, currentY + 42, { align: 'center', width: 40 });

      // Digitally Signed Box
      doc.fillColor('#F9FAFB').rect(PAGE_WIDTH - 180, currentY, 140, 60).fill();

      const sigBuffer = parseDataUriImage(options.doctorSignature);
      const sealBuffer = parseDataUriImage(options.doctorSealImage);

      if (sigBuffer) {
        doc.image(sigBuffer, PAGE_WIDTH - 170, currentY + 5, { fit: [120, 50], align: 'center', valign: 'center' });
      } else {
        doc.fillColor('#9CA3AF').font('Helvetica-Oblique').fontSize(14).text('Digitally Signed', PAGE_WIDTH - 180, currentY + 23, { align: 'center', width: 140 });
      }

      if (sealBuffer) {
        // Overlay seal partially if it exists
        doc.image(sealBuffer, PAGE_WIDTH - 200, currentY - 20, { fit: [60, 60] });
      }

      doc.strokeColor('#111827').lineWidth(1).moveTo(PAGE_WIDTH - 180, currentY + 70).lineTo(PAGE_WIDTH - 40, currentY + 70).stroke();
      doc.fillColor('#111827').fontSize(10).font('Helvetica-Bold').text('Dr. ' + doctorName, PAGE_WIDTH - 180, currentY + 78, { align: 'center', width: 140 });
      doc.fillColor('#6B7280').fontSize(8).font('Helvetica').text('Physician', PAGE_WIDTH - 180, currentY + 90, { align: 'center', width: 140 });

      // Verification Watermark (Background-ish)
      doc.save().rotate(-45, { origin: [PAGE_WIDTH / 2, PAGE_HEIGHT / 2] });
      doc.fillColor('#F3F4F6').fontSize(60).font('Helvetica-Bold').opacity(0.1);
      doc.text('VERIFIED AUTHENTIC', 0, PAGE_HEIGHT / 2 - 100, { align: 'center', width: PAGE_WIDTH });
      doc.restore();

      const pages = doc.bufferedPageRange().count;
      for (let i = 0; i < pages; i++) {
        doc.switchToPage(i);
        drawFooter(doc, i + 1);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });

module.exports = { generatePrescriptionPdfBuffer };
