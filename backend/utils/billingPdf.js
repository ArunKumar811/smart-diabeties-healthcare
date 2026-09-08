const PDFDocument = require('pdfkit');

const safeText = (value, fallback = 'N/A') => {
    if (value === null || value === undefined) return fallback;
    const text = String(value).trim();
    return text || fallback;
};

const formatCurrency = (value) =>
    `INR ${Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const THEME_COLOR = '#0f4c5c'; // Matching billing page theme

const drawHeader = (doc, billId, date) => {
    // Top Banner
    doc.rect(0, 0, PAGE_WIDTH, 15).fill(THEME_COLOR);

    // logo/Name
    doc.fillColor(THEME_COLOR).fontSize(20).font('Helvetica-Bold').text('Smart Healthcare', 40, 40);
    doc.fillColor('#6B7280').fontSize(10).font('Helvetica').text('Digital Billing Invoice', 40, 65);

    // Bill ID Box
    doc.strokeColor('#E5E7EB').lineWidth(1);
    doc.rect(PAGE_WIDTH - 200, 40, 160, 60).stroke();

    doc.fillColor('#6B7280').fontSize(8).font('Helvetica-Bold').text('INVOICE ID', PAGE_WIDTH - 190, 50);
    doc.fillColor('#111827').fontSize(10).font('Helvetica-Bold').text(billId, PAGE_WIDTH - 190, 62);

    doc.fillColor('#6B7280').fontSize(8).font('Helvetica-Bold').text('DATE', PAGE_WIDTH - 190, 78);
    doc.fillColor('#111827').fontSize(10).font('Helvetica').text(date, PAGE_WIDTH - 190, 90);

    // Divider
    doc.strokeColor(THEME_COLOR).lineWidth(2).moveTo(40, 120).lineTo(PAGE_WIDTH - 40, 120).stroke();
};

const drawFooter = (doc, pageNum) => {
    doc.fillColor('#9CA3AF').fontSize(8).font('Helvetica');
    doc.text(`Page ${pageNum}`, 0, PAGE_HEIGHT - 30, { align: 'center', width: PAGE_WIDTH });
    doc.text('Thank you for choosing Smart Healthcare', 0, PAGE_HEIGHT - 45, { align: 'center', width: PAGE_WIDTH });
};

const generateBillingPdfBuffer = (bill, patient, forcedStatus = '') =>
    new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
            const chunks = [];
            doc.on('data', chunk => chunks.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            // Safe data extraction
            const billDate = bill.createdAt ? new Date(bill.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : new Date().toLocaleDateString('en-IN');
            const patientName = `${patient?.userId?.firstName || patient?.name || 'Patient'} ${patient?.userId?.lastName || ''}`.trim() || 'Patient';
            const billId = bill.billId || `BILL${String(bill._id || '').slice(-6).toUpperCase()}`;

            drawHeader(doc, billId, billDate);

            let currentY = 140;

            // Status Badge
            const status = forcedStatus || bill.paymentStatus || 'pending';
            let statusColor = '#f59e0b'; // pending - orange
            let statusText = status.toUpperCase();

            if (status === 'paid') {
                statusColor = '#10b981'; // green
            } else if (status === 'overdue' || status === 'failed') {
                statusColor = '#ef4444'; // red
                statusText = status === 'failed' ? 'PAYMENT FAILED' : 'OVERDUE';
            }

            doc.rect(PAGE_WIDTH - 140, currentY, 100, 25).fill(statusColor);
            doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold').text(statusText, PAGE_WIDTH - 140, currentY + 8, { align: 'center', width: 100 });

            // Patient Info
            doc.fillColor('#111827').fontSize(12).font('Helvetica-Bold').text('BILLED TO:', 40, currentY);
            doc.fontSize(14).text(patientName, 40, currentY + 20);
            doc.fillColor('#4B5563').fontSize(10).font('Helvetica').text(`Patient ID: ${patient?.patientId || 'N/A'}`, 40, currentY + 40);
            doc.text(`Contact: ${patient?.userId?.phone || 'N/A'}`, 40, currentY + 55);

            currentY += 100;

            // Table Header
            doc.rect(40, currentY, PAGE_WIDTH - 80, 25).fill('#f3f4f6');
            doc.fillColor('#374151').fontSize(9).font('Helvetica-Bold');
            doc.text('DESCRIPTION', 50, currentY + 8);
            doc.text('QTY', 300, currentY + 8, { width: 40, align: 'right' });
            doc.text('UNIT PRICE', 360, currentY + 8, { width: 80, align: 'right' });
            doc.text('TOTAL', 460, currentY + 8, { width: 80, align: 'right' });

            currentY += 25;

            // Items - ensure it's an array
            const items = Array.isArray(bill.items) ? bill.items : [];
            if (items.length === 0) {
                // Add a default item if no items exist
                items.push({
                    description: 'Consultation/Service',
                    quantity: 1,
                    unitPrice: bill.totalAmount || 0,
                    total: bill.totalAmount || 0
                });
            }

            items.forEach((item, index) => {
                const description = safeText(item.description, 'Service');
                const quantity = Number(item.quantity || 1);
                const unitPrice = Number(item.unitPrice || 0);
                const total = Number(item.total || (quantity * unitPrice));

                doc.fillColor('#111827').fontSize(10).font('Helvetica').text(description, 50, currentY + 10);
                doc.text(String(quantity), 300, currentY + 10, { width: 40, align: 'right' });
                doc.text(formatCurrency(unitPrice), 360, currentY + 10, { width: 80, align: 'right' });
                doc.text(formatCurrency(total), 460, currentY + 10, { width: 80, align: 'right' });

                currentY += 30;

                // Draw line
                doc.strokeColor('#eee').lineWidth(0.5).moveTo(40, currentY).lineTo(PAGE_WIDTH - 40, currentY).stroke();
            });

            // Totals - ensure numeric values
            currentY += 20;
            doc.lineWidth(1).strokeColor('#000').moveTo(350, currentY).lineTo(PAGE_WIDTH - 40, currentY).stroke();
            currentY += 10;

            const subtotal = Number(bill.subtotal || bill.totalAmount || 0);
            const tax = Number(bill.tax || 0);
            const discount = Number(bill.discount || 0);
            const totalAmount = Number(bill.totalAmount || 0);

            const rightLabelX = 350;
            const rightValueX = 460;
            const rightValueWidth = 80;

            doc.fillColor('#4B5563').fontSize(10).font('Helvetica').text('Subtotal', rightLabelX, currentY);
            doc.fillColor('#111827').text(formatCurrency(subtotal), rightValueX, currentY, { width: rightValueWidth, align: 'right' });

            currentY += 20;
            doc.fillColor('#4B5563').text('Tax', rightLabelX, currentY);
            doc.fillColor('#111827').text(formatCurrency(tax), rightValueX, currentY, { width: rightValueWidth, align: 'right' });

            currentY += 20;
            doc.fillColor('#4B5563').text('Discount', rightLabelX, currentY);
            doc.fillColor('#111827').text(`- ${formatCurrency(discount)}`, rightValueX, currentY, { width: rightValueWidth, align: 'right' });

            currentY += 30;
            doc.rect(rightLabelX - 10, currentY - 10, 205, 40).fill(THEME_COLOR);
            doc.fillColor('#FFFFFF').fontSize(12).font('Helvetica-Bold').text('TOTAL AMOUNT', rightLabelX, currentY + 5);
            doc.text(formatCurrency(totalAmount), rightValueX, currentY + 5, { width: rightValueWidth, align: 'right' });

            // Watermark if failed
            if (status === 'failed') {
                doc.save().rotate(-45, { origin: [PAGE_WIDTH / 2, PAGE_HEIGHT / 2] });
                doc.fillColor('#ef4444').fontSize(60).font('Helvetica-Bold').opacity(0.1);
                doc.text('PAYMENT FAILED', 0, PAGE_HEIGHT / 2 - 100, { align: 'center', width: PAGE_WIDTH });
                doc.restore();
            } else if (status === 'paid') {
                doc.save().rotate(-45, { origin: [PAGE_WIDTH / 2, PAGE_HEIGHT / 2] });
                doc.fillColor('#10b981').fontSize(60).font('Helvetica-Bold').opacity(0.1);
                doc.text('PAYMENT SUCCESSFUL', 0, PAGE_HEIGHT / 2 - 100, { align: 'center', width: PAGE_WIDTH });
                doc.restore();
            }

            const pages = doc.bufferedPageRange().count;
            for (let i = 0; i < pages; i++) {
                doc.switchToPage(i);
                drawFooter(doc, i + 1);
            }

            doc.end();
        } catch (err) {
            console.error('PDF generation error:', err);
            reject(err);
        }
    });

module.exports = { generateBillingPdfBuffer };
