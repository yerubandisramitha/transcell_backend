const PDFDocument = require('pdfkit');
import fs from 'fs';
import path from 'path';

interface ReportData {
    sample_received_date: string;
    sample_processed_date: string;
    technical_processing: {
        cd34_cell_count: string;
        cd34_viability: string;
        cryopreservation_date: string;
        cryopreservation_expiry: string;
        hiv_test: string;
        hbsag_test: string;
        hcv_test: string;
        vdrl_test: string;
        cmv_igm_test: string;
        lepto_igm_test: string;
        htlv_test: string;
        malaria_test: string;
        pre_sterility_test: string;
        post_sterility_test: string;
        total_cell_count: string;
        collected_volume: string;
        final_storage_volume: string;
        storage_plan: string;
        storage_tank_no: string;
        storage_quadrant_no: string;
        storage_frame_no: string;
        storage_slot_no: string;
        report_generated: boolean;
        // Sample reception fields
        sample_received_date_time?: string;
        received_by?: string;
        source_received_by?: string;
        kitbox_temperature?: string;
        // Contents fields
        blood_bag?: boolean;
        gel_packs?: boolean;
        cord_tissue?: boolean;
        maternal_blood?: boolean;
        checklist_duly_filled?: boolean;
        sample_status?: 'accepted' | 'rejected';
    };
    sample_collection: {
        baby_weight: string;
        date_of_delivery: string;
        hospital_name: string;
        hospital_city: string;
        nature_of_collection: string;
        nature_of_delivery: string;   
        nature_of_pregnancy: string;
        obstretician_name: string;
        sex_of_baby: string;   
        time_interval: string;
        time_of_delivery: string;
    }
}

interface LeadData {
    mother_name?: string;
    father_name?: string;
    date_of_delivery?: string;
    client_unique_id?: string;
    delivery_hospital_name?: string;
    time_of_delivery?: string;
    sample_received_date?: string;
}

class ReportService {
    private assetsPath: string;

    constructor() {
        // Use file_upload_service assets path
        // Try multiple paths to handle both dev and production builds
        const possiblePaths = [
            path.join(__dirname, '../../assets'),
            path.join(process.cwd(), 'apps/file_upload_service/src/assets'),
            path.join(process.cwd(), 'src/assets'),
            path.join(__dirname, '../../../assets'),
        ];
        
        // Find the first existing path
        const foundPath = possiblePaths.find(p => fs.existsSync(p));
        
        if (foundPath) {
            this.assetsPath = foundPath;
            console.log('Assets path found:', this.assetsPath);
        } else {
            // Fallback to first path
            this.assetsPath = possiblePaths[0];
            console.warn('Assets path not found, using fallback:', this.assetsPath);
        }
    }

    private formatDate(dateStr: string): string {
        if (!dateStr) return '';
        try {
            const date = new Date(dateStr);
            const day = String(date.getDate()).padStart(2, '0');
            const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December'];
            const month = monthNames[date.getMonth()];
            const year = date.getFullYear();
            return `${day} ${month} ${year}`;
        } catch {
            return dateStr;
        }
    }

    private formatTestResult(value: string): string {
        const lower = value.toLowerCase();
        if (lower.includes('reactive') || lower.includes('positive')) {
            return lower.includes('reactive') ? 'Reactive' : 'Positive';
        }
        if (lower.includes('non-reactive') || lower.includes('negative')) {
            return lower.includes('non-reactive') ? 'Non-Reactive' : 'Negative';
        }
        return value;
    }

    private drawImageIfSupported(doc: any, imagePath: string, x: number, y: number, options?: any): boolean {
        if (!imagePath) {
            return false;
        }

        const supportedExtensions = new Set(['.png', '.jpg', '.jpeg']);
        const extension = path.extname(imagePath).toLowerCase();

        if (!supportedExtensions.has(extension)) {
            console.warn(`Skipping unsupported image format for PDFKit: ${imagePath}`);
            return false;
        }

        if (!fs.existsSync(imagePath)) {
            console.warn(`Image not found at path: ${imagePath}`);
            return false;
        }

        try {
            doc.image(imagePath, x, y, options);
            return true;
        } catch (error) {
            console.error(`Error loading image ${imagePath}:`, error);
            return false;
        }
    }

    async generateCertificate(data: ReportData, leadData: LeadData): Promise<Buffer> {
        console.log("generateCertificate - technical_processing:", JSON.stringify(data.technical_processing, null, 2));
        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({
                    size: 'A4',
                    margins: { top: 50, bottom: 50, left: 50, right: 50 }
                });

                const chunks: Buffer[] = [];
                doc.on('data', (chunk: Buffer) => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', reject);

                // Header with logo
                const logoPath = path.join(this.assetsPath, 'TRANSCELL BIOSCIENCES.png');
                const headerLogoRendered = this.drawImageIfSupported(doc, logoPath, 250, 30, { width: 100, height: 40 });

                if (!headerLogoRendered) {
                    console.warn('Header logo not rendered for certificate page');
                }

                // Title
                doc.fontSize(24)
                    .fillColor('#1a4d7a')
                    .text('Certificate', 250, 90, { align: 'center' });

                doc.fontSize(18)
                    .fillColor('#1a4d7a')
                    .text('FOR STEMCELL STORAGE', 250, 120, { align: 'center' });

                // Introductory text
                doc.fontSize(11)
                    .fillColor('#8B4513')
                    .text('This is to certify that your Baby\'s Umbilical Cord Derived Stem cells were successfully Processed & Cryopreserved', 50, 170, { align: 'center', width: 500 });

                doc.fontSize(12)
                    .fillColor('#D4AF37')
                    .text('As per our Records', 250, 195, { align: 'center' })
                    .moveDown();

                // Information table
                let yPos = 200;
                const lineHeight = 18;
                const leftCol = 50;
                const rightCol = 280;

                doc.fontSize(10).fillColor('#000000');

                const infoData = [
                    ['Mother Name:', leadData.mother_name || 'N/A'],
                    ['Father Name:', leadData.father_name || 'N/A'],
                    ['Date of Delivery:', this.formatDate(data.sample_collection.date_of_delivery || '')],
                    ['Client Unique ID:', leadData.client_unique_id || 'N/A'],
                    ['Sample Processed Date:', this.formatDate(data.sample_processed_date)],
                    ['CD34+ Cell Count/uL:', data.technical_processing.cd34_cell_count || 'N/A'],
                    ['Viability of CD34+ Cells:', `${data.technical_processing.cd34_viability}%` || 'N/A'],
                    ['Cryopreservation Date:', this.formatDate(data.technical_processing.cryopreservation_date)],
                    ['Cryopreservation Expiry Date:', data.technical_processing.cryopreservation_expiry || 'Life Time Of The Baby'],
                    ['Sample Received Date Time:', data.technical_processing.sample_received_date_time || 'N/A'],
                    ['Received By:', data.technical_processing.received_by || 'N/A'],
                    ['Source Received By:', data.technical_processing.source_received_by || 'N/A'],
                    ['Kitbox Temperature:', data.technical_processing.kitbox_temperature || 'N/A'],
                    ['Blood Bag:', data.technical_processing.blood_bag ? 'Yes' : 'No'],
                    ['Gel Packs:', data.technical_processing.gel_packs ? 'Yes' : 'No'],
                    ['Cord Tissue:', data.technical_processing.cord_tissue ? 'Yes' : 'No'],
                    ['Maternal Blood:', data.technical_processing.maternal_blood ? 'Yes' : 'No'],
                    ['Checklist Duly Filled:', data.technical_processing.checklist_duly_filled ? 'Yes' : 'No'],
                    ['Sample Status:', data.technical_processing.sample_status || 'N/A'],
                ];

                infoData.forEach(([label, value]) => {
                    doc.text(label, leftCol, yPos);
                    doc.text(value, rightCol, yPos);
                    yPos += lineHeight;
                });

                // Signature section
                yPos += 20;
                doc.fontSize(10)
                    .fillColor('#808080')
                    .font('Helvetica-Oblique')
                    .text('Authorized Signature', leftCol, yPos);

                // Footer
                const footerY = 700;
                const isoPath = path.join(this.assetsPath, 'iso9001.png');
                this.drawImageIfSupported(doc, isoPath, 50, footerY, { width: 50, height: 50 });

                doc.fontSize(20)
                    .fillColor('#1a4d7a')
                    .font('Helvetica-Bold')
                    .text('TRANSCELL', 250, footerY + 10, { align: 'center' });

                doc.fontSize(14)
                    .fillColor('#1a4d7a')
                    .text('Biosciences', 250, footerY + 35, { align: 'center' });

                // Note
                doc.fontSize(8)
                    .fillColor('#8B4513')
                    .text('*Note: Partial reproduction of this certificate is not permitted*', 50, 750, { align: 'center', width: 500 });

                doc.end();
            } catch (error) {
                reject(error);
            }
        });
    }

    async generateScreeningReport(data: ReportData, leadData: LeadData): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({
                    size: 'A4',
                    margins: { top: 50, bottom: 50, left: 50, right: 50 }
                });

                const chunks: Buffer[] = [];
                doc.on('data', (chunk: Buffer) => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', reject);

                // Title
                doc.fontSize(20)
                    .fillColor('#333333')
                    .text('Maternal & Cord Blood Screening', 250, 50, { align: 'center' });

                // Golden line
                doc.rect(50, 80, 500, 2)
                    .fillColor('#D4AF37')
                    .fill();

                // Patient Information
                let yPos = 100;
                doc.fontSize(12)
                    .fillColor('#000000')
                    .rect(50, yPos, 500, 60)
                    .strokeColor('#D4AF37')
                    .lineWidth(2)
                    .stroke();

                doc.fontSize(11)
                    .fillColor('#000000')
                    .text('MOTHER NAME:', 60, yPos + 10);
                doc.text(leadData.mother_name || 'N/A', 200, yPos + 10);

                doc.text('UNIQUE ID:', 60, yPos + 30);
                doc.text(leadData.client_unique_id || 'N/A', 200, yPos + 30);

                doc.text('TEST DATE:', 300, yPos + 30);
                doc.text(this.formatDate(data.sample_processed_date), 400, yPos + 30);

                // Test Results Table
                yPos = 180;
                const tableTop = yPos;
                const rowHeight = 25;
                const col1Width = 350;
                const col2Width = 200;

                // Header
                doc.rect(50, tableTop, col1Width, rowHeight)
                    .fillColor('#1a4d7a')
                    .fill();
                doc.rect(400, tableTop, col2Width, rowHeight)
                    .fillColor('#1a4d7a')
                    .fill();

                doc.fontSize(11)
                    .fillColor('#FFFFFF')
                    .font('Helvetica-Bold')
                    .text('TEST DESCRIPTION', 60, tableTop + 8);
                doc.text('RESULT', 410, tableTop + 8);

                // Test rows
                const tests = [
                    ['HIV I & II', this.formatTestResult(data.technical_processing.hiv_test)],
                    ['HBsAg', this.formatTestResult(data.technical_processing.hbsag_test)],
                    ['HCV', this.formatTestResult(data.technical_processing.hcv_test)],
                    ['VDRL', this.formatTestResult(data.technical_processing.vdrl_test)],
                    ['CMV IgM', this.formatTestResult(data.technical_processing.cmv_igm_test)],
                    ['Lepto IgM', this.formatTestResult(data.technical_processing.lepto_igm_test)],
                    ['HTLV 1 & 2', this.formatTestResult(data.technical_processing.htlv_test)],
                    ['Malaria Antigen', this.formatTestResult(data.technical_processing.malaria_test)],
                    ['Pre Sterility Test', data.technical_processing.pre_sterility_test || 'N/A'],
                    ['Post Sterility Test', data.technical_processing.post_sterility_test || 'N/A'],
                    ['Total Cell Count /uL', data.technical_processing.total_cell_count || 'N/A'],
                    ['Absolute CD 34+ Cell Count /uL', data.technical_processing.cd34_cell_count || 'N/A'],
                    ['CD 34+ Cell Viability', `${data.technical_processing.cd34_viability}%` || 'N/A'],
                ];

                doc.fontSize(10).fillColor('#000000').font('Helvetica');
                tests.forEach(([test, result], index) => {
                    const rowY = tableTop + (index + 1) * rowHeight;

                    // Draw borders
                    doc.rect(50, rowY, col1Width, rowHeight)
                        .strokeColor('#D4AF37')
                        .lineWidth(0.5)
                        .stroke();
                    doc.rect(400, rowY, col2Width, rowHeight)
                        .strokeColor('#D4AF37')
                        .lineWidth(0.5)
                        .stroke();

                    doc.text(test, 60, rowY + 8);
                    doc.text(result, 410, rowY + 8);
                });

                // Footer
                const footerY = 650;
                doc.fontSize(10)
                    .fillColor('#808080')
                    .font('Helvetica-Oblique')
                    .text('Authorized Signature', 50, footerY);

                const logoPath = path.join(this.assetsPath, 'TRANSCELL BIOSCIENCES.png');
                this.drawImageIfSupported(doc, logoPath, 250, footerY - 10, { width: 100, height: 40 });

                const isoPath = path.join(this.assetsPath, 'iso9001.png');
                this.drawImageIfSupported(doc, isoPath, 450, footerY - 5, { width: 40, height: 40 });

                doc.end();
            } catch (error) {
                reject(error);
            }
        });
    }

    async generateSampleAccountability(data: ReportData, leadData: LeadData): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({
                    size: 'A4',
                    margins: { top: 50, bottom: 50, left: 50, right: 50 }
                });

                const chunks: Buffer[] = [];
                doc.on('data', (chunk: Buffer) => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', reject);

                // Title
                doc.fontSize(20)
                    .fillColor('#333333')
                    .text('Sample Accountability', 250, 50, { align: 'center' });

                let yPos = 80;
                const lineHeight = 18;
                const leftCol = 50;
                const rightCol = 280;

                doc.fontSize(10).fillColor('#000000');

                const infoData = [
                    ['MOTHER NAME:', leadData.mother_name || 'N/A'],
                    ['UNIQUE ID:', leadData.client_unique_id || 'N/A'],
                    ['Delivery Hospital Name:', leadData.delivery_hospital_name || 'N/A'],
                    ['Date of Delivery:', this.formatDate(leadData.date_of_delivery || '')],
                    ['Time of Delivery:', leadData.time_of_delivery || 'N/A'],
                    ['Sample Received Date:', this.formatDate(leadData.sample_received_date || '')],
                    ['Sample Processed Date:', this.formatDate(data.sample_processed_date)],
                    ['Collected Cord Blood Volume:', `${data.technical_processing.collected_volume}ML` || 'N/A'],
                    ['Final Storage Product Volume including Cryoprotectant:', `${data.technical_processing.final_storage_volume} ML` || 'N/A'],
                    ['Product Storage Plan:', data.technical_processing.storage_plan || 'N/A'],
                    ['Total Cell Count in Product /uL:', data.technical_processing.total_cell_count || 'N/A'],
                    ['Absolute CD 34+ Cell Count in Product /uL:', data.technical_processing.cd34_cell_count || 'N/A'],
                    ['CD 34+ Cell Viability in Product:', `${data.technical_processing.cd34_viability}%` || 'N/A'],
                    ['Product Cryopreservation Date:', this.formatDate(data.technical_processing.cryopreservation_date)],
                    ['Product Cryopreservation Tank No.:', data.technical_processing.storage_tank_no || 'N/A'],
                    ['Product Cryopreservation Quadrant No.:', data.technical_processing.storage_quadrant_no || 'N/A'],
                    ['Product Cryopreservation Frame No.:', data.technical_processing.storage_frame_no || 'N/A'],
                    ['Product Cryopreservation Slot No.:', data.technical_processing.storage_slot_no || 'N/A'],
                    ['Product Cryopreservation Ending Date:', data.technical_processing.cryopreservation_expiry || 'Life Time Of The Baby'],
                    ['Sample Received Date Time:', data.technical_processing.sample_received_date_time || 'N/A'],
                    ['Received By:', data.technical_processing.received_by || 'N/A'],
                    ['Source Received By:', data.technical_processing.source_received_by || 'N/A'],
                    ['Kitbox Temperature:', data.technical_processing.kitbox_temperature || 'N/A'],
                    ['Blood Bag:', data.technical_processing.blood_bag ? 'Yes' : 'No'],
                    ['Gel Packs:', data.technical_processing.gel_packs ? 'Yes' : 'No'],
                    ['Cord Tissue:', data.technical_processing.cord_tissue ? 'Yes' : 'No'],
                    ['Maternal Blood:', data.technical_processing.maternal_blood ? 'Yes' : 'No'],
                    ['Checklist Duly Filled:', data.technical_processing.checklist_duly_filled ? 'Yes' : 'No'],
                    ['Sample Status:', data.technical_processing.sample_status || 'N/A'],
                ];

                infoData.forEach(([label, value]) => {
                    doc.text(label, leftCol, yPos);
                    doc.text(value, rightCol, yPos);
                    yPos += lineHeight;
                });

                // Footer
                const footerY = 650;
                doc.fontSize(10)
                    .fillColor('#808080')
                    .font('Helvetica-Oblique')
                    .text('Authorized Signature', leftCol, footerY);

                const logoPath = path.join(this.assetsPath, 'TRANSCELL BIOSCIENCES.png');
                this.drawImageIfSupported(doc, logoPath, 250, footerY - 10, { width: 100, height: 40 });

                const isoPath = path.join(this.assetsPath, 'iso9001.png');
                this.drawImageIfSupported(doc, isoPath, 450, footerY - 5, { width: 40, height: 40 });

                doc.end();
            } catch (error) {
                reject(error);
            }
        });
    }

    async generateAllReports(data: ReportData, leadData: LeadData): Promise<{
        certificate: Buffer;
        screening: Buffer;
        accountability: Buffer;
    }> {
        const [certificate, screening, accountability] = await Promise.all([
            this.generateCertificate(data, leadData),
            this.generateScreeningReport(data, leadData),
            this.generateSampleAccountability(data, leadData)
        ]);

        return { certificate, screening, accountability };
    }

    async generateCombinedReport(data: ReportData, leadData: LeadData): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({
                    size: 'A4',
                    margins: { top: 20, bottom: 20, left: 50, right: 50 }
                });

                const chunks: Buffer[] = [];
                doc.on('data', (chunk: Buffer) => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', reject);

                const pageWidth = 595.28; // A4 width in points
                const pageCenter = pageWidth / 2;

                // Logo paths - check if they exist
                const logoPath = path.join(this.assetsPath, 'TRANSCELL BIOSCIENCES.png');
                const isoPath = path.join(this.assetsPath, 'iso9001.png');
                const cdscoPath = path.join(this.assetsPath, 'cdsco.png');
                
                console.log('Logo paths:', { logoPath, isoPath, cdscoPath });
                console.log('Logo exists:', {
                    logo: fs.existsSync(logoPath),
                    iso: fs.existsSync(isoPath),
                    cdsco: fs.existsSync(cdscoPath)
                });

                // ========== PAGE 1: CERTIFICATE ==========
                // Header with TRANSCELL logo at top center
                let currentY = 10;
                const certificateLogoRendered = this.drawImageIfSupported(doc, logoPath, pageCenter - 75, currentY, { width: 150, height: 60 });

                if (certificateLogoRendered) {
                    currentY += 75;
                } else {
                    // If logo not rendered, add text header
                    doc.fontSize(16)
                        .fillColor('#1a4d7a')
                        .font('Helvetica-Bold')
                        .text('TRANSCELL BIOSCIENCES', pageCenter, currentY, { align: 'center' });
                    currentY += 30;
                }

                // Title - properly centered
                const contentWidth = 495.28; // A4 width (595.28) - left margin (50) - right margin (50)
                const contentLeft = 50; // Left margin
                
                doc.fontSize(24)
                    .fillColor('#1a4d7a')
                    .font('Helvetica-Bold')
                    .text('Certificate', contentLeft, currentY, { align: 'center', width: contentWidth });

                doc.fontSize(18)
                    .fillColor('#1a4d7a')
                    .font('Helvetica-Bold')
                    .text('FOR STEMCELL STORAGE', contentLeft, currentY + 30, { align: 'center', width: contentWidth });

                currentY += 80;

                // Introductory text
                doc.fontSize(11)
                    .fillColor('#8B4513')
                    .text('This is to certify that your Baby\'s Umbilical Cord', contentLeft, currentY, { align: 'center', width: contentWidth });

                currentY += 18; // Move to next line

                doc.fontSize(11)
                    .fillColor('#8B4513')
                    .text('Derived Stem cells were successfully Processed & Cryopreserved', contentLeft, currentY, { align: 'center', width: contentWidth });

                currentY += 25; // Space before next line

                doc.fontSize(12)
                    .fillColor('#D4AF37')
                    .text('As per our Records', contentLeft, currentY, { align: 'center', width: contentWidth });

                currentY += 60;

                // Information table with borders - centered
                const lineHeight = 22;
                const tableWidth = 450;
                const tableLeft = pageCenter - (tableWidth / 2);
                const labelWidth = 200;
                const valueWidth = 250;
                const valueLeft = tableLeft + labelWidth + 10;

                doc.fontSize(10).fillColor('#000000');

                const infoData = [
                    ['Mother Name:', leadData.mother_name || 'N/A'],
                    ['Father Name:', leadData.father_name || 'N/A'],
                    ['Date of Delivery:', this.formatDate(data.sample_collection?.date_of_delivery || '')],
                    ['Client Unique ID:', leadData.client_unique_id || 'N/A'],
                    ['Sample Processed Date:', this.formatDate(data.sample_processed_date)],
                    ['CD34+ Cell Count/uL:', data.technical_processing.cd34_cell_count || 'N/A'],
                    ['Viability of CD34+ Cells:', `${data.technical_processing.cd34_viability}%` || 'N/A'],
                    ['Cryopreservation Date:', this.formatDate(data.technical_processing.cryopreservation_date)],
                    ['Cryopreservation Expiry Date:', data.technical_processing.cryopreservation_expiry || 'Life Time Of The Baby'],
                    ['Sample Received Date Time:', data.technical_processing.sample_received_date_time || 'N/A'],
                    ['Received By:', data.technical_processing.received_by || 'N/A'],
                    ['Source Received By:', data.technical_processing.source_received_by || 'N/A'],
                    ['Kitbox Temperature:', data.technical_processing.kitbox_temperature || 'N/A'],
                    ['Blood Bag:', data.technical_processing.blood_bag ? 'Yes' : 'No'],
                    ['Gel Packs:', data.technical_processing.gel_packs ? 'Yes' : 'No'],
                    ['Cord Tissue:', data.technical_processing.cord_tissue ? 'Yes' : 'No'],
                    ['Maternal Blood:', data.technical_processing.maternal_blood ? 'Yes' : 'No'],
                    ['Checklist Duly Filled:', data.technical_processing.checklist_duly_filled ? 'Yes' : 'No'],
                    ['Sample Status:', data.technical_processing.sample_status || 'N/A'],
                ];

                // Draw table with borders
                const tableStartY = currentY - 5;
                const tableHeight = infoData.length * lineHeight;
                
                // Draw outer border
                doc.rect(tableLeft, tableStartY, tableWidth, tableHeight)
                    .strokeColor('#D4AF37')
                    .lineWidth(1)
                    .stroke();

                // Draw vertical line between columns (once, outside loop)
                doc.moveTo(tableLeft + labelWidth + 5, tableStartY)
                    .lineTo(tableLeft + labelWidth + 5, tableStartY + tableHeight)
                    .strokeColor('#D4AF37')
                    .lineWidth(0.5)
                    .stroke();

                infoData.forEach(([label, value], index) => {
                    const rowY = currentY;
                    
                    // Draw horizontal line between rows
                    if (index > 0) {
                        doc.moveTo(tableLeft, rowY - 5)
                            .lineTo(tableLeft + tableWidth, rowY - 5)
                            .strokeColor('#D4AF37')
                            .lineWidth(0.5)
                            .stroke();
                    }

                    doc.text(label, tableLeft + 5, rowY + 5, { width: labelWidth - 10 });
                    doc.text(value, valueLeft, rowY + 5, { width: valueWidth - 10 });
                    currentY += lineHeight;
                });

                // Footer with logos and company name - adjust position to avoid overlap
                const tableEndY1 = currentY;
                const footerY = Math.max(tableEndY1 + 40, 680);
                let footerX = 50;

                // Signature section - positioned above footer to avoid overlap
                // doc.fontSize(10)
                //     .fillColor('#808080')
                //     .font('Helvetica-Oblique')
                //     .text('Authorized Signature', tableLeft, footerY - 30);

                if (this.drawImageIfSupported(doc, isoPath, footerX, footerY, { width: 60, height: 60 })) {
                    footerX += 80;
                }

                if (this.drawImageIfSupported(doc, cdscoPath, footerX, footerY, { width: 60, height: 60 })) {
                    footerX += 80;
                }

                // doc.fontSize(20)
                //     .fillColor('#1a4d7a')
                //     .font('Helvetica-Bold')
                //     .text('TRANSCELL', pageCenter, footerY + 10, { align: 'center', width: 495 });

                // doc.fontSize(14)
                //     .fillColor('#1a4d7a')
                //     .text('Biosciences', pageCenter, footerY + 35, { align: 'center', width: 495 });

                // Note - add space after table
                currentY += 30; // Add space between table and note
                doc.fontSize(11)
                    .fillColor('#8B4513')
                    .text('*Note: Partial reproduction of this certificate is not permitted*', contentLeft, currentY, { align: 'center', width: contentWidth });

                // ========== PAGE 2: SCREENING REPORT ==========
                doc.addPage();

                // Header with TRANSCELL logo at top center
                currentY = 10;
                const screeningLogoRendered = this.drawImageIfSupported(doc, logoPath, pageCenter - 75, currentY, { width: 150, height: 60 });
                if (screeningLogoRendered) {
                    currentY += 75;
                } else {
                    doc.fontSize(16)
                        .fillColor('#1a4d7a')
                        .font('Helvetica-Bold')
                        .text('TRANSCELL BIOSCIENCES', pageCenter, currentY, { align: 'center' });
                    currentY += 30;
                }

                // Title - properly centered
                const contentWidth2 = 495.28; // A4 width (595.28) - left margin (50) - right margin (50)
                const contentLeft2 = 50; // Left margin
                
                doc.fontSize(20)
                    .fillColor('#333333')
                    .font('Helvetica-Bold')
                    .text('Maternal & Cord Blood Screening', contentLeft2, currentY, { align: 'center', width: contentWidth2 });

                // Golden line
                const lineWidth = 450;
                const lineLeft = pageCenter - (lineWidth / 2);
                doc.rect(lineLeft, currentY + 30, lineWidth, 2)
                    .fillColor('#D4AF37')
                    .fill();

                currentY += 50;

                // Patient Information - centered
                const infoBoxWidth = 450;
                const infoBoxLeft = pageCenter - (infoBoxWidth / 2);
                doc.fontSize(12)
                    .fillColor('#000000')
                    .rect(infoBoxLeft, currentY, infoBoxWidth, 60)
                    .strokeColor('#D4AF37')
                    .lineWidth(2)
                    .stroke();

                doc.fontSize(11)
                    .fillColor('#000000')
                    .text('MOTHER NAME:', infoBoxLeft + 10, currentY + 10);
                doc.text(leadData.mother_name || 'N/A', infoBoxLeft + 150, currentY + 10);

                doc.text('UNIQUE ID:', infoBoxLeft + 10, currentY + 30);
                doc.text(leadData.client_unique_id || 'N/A', infoBoxLeft + 150, currentY + 30);

                doc.text('TEST DATE:', infoBoxLeft + 250, currentY + 30);
                doc.text(this.formatDate(data.sample_processed_date), infoBoxLeft + 350, currentY + 30);

                currentY += 80;

                // Test Results Table - centered
                const tableWidth2 = 450;
                const tableLeft2 = pageCenter - (tableWidth2 / 2);
                const col1Width = 300;
                const col2Width = 150;
                const headerHeight = 30;
                const rowHeight = 30;

                // Calculate total table height
                const tests = [
                    ['HIV I & II', this.formatTestResult(data.technical_processing.hiv_test)],
                    ['HBsAg', this.formatTestResult(data.technical_processing.hbsag_test)],
                    ['HCV', this.formatTestResult(data.technical_processing.hcv_test)],
                    ['VDRL', this.formatTestResult(data.technical_processing.vdrl_test)],
                    ['CMV IgM', this.formatTestResult(data.technical_processing.cmv_igm_test)],
                    ['Lepto IgM', this.formatTestResult(data.technical_processing.lepto_igm_test)],
                    ['HTLV 1 & 2', this.formatTestResult(data.technical_processing.htlv_test)],
                    ['Malaria Antigen', this.formatTestResult(data.technical_processing.malaria_test)],
                    ['Pre Sterility Test', data.technical_processing.pre_sterility_test || 'N/A'],
                    ['Post Sterility Test', data.technical_processing.post_sterility_test || 'N/A'],
                    ['Total Cell Count /uL', data.technical_processing.total_cell_count || 'N/A'],
                    ['Absolute CD 34+ Cell Count /uL', data.technical_processing.cd34_cell_count || 'N/A'],
                    ['CD 34+ Cell Viability', `${data.technical_processing.cd34_viability}%` || 'N/A'],
                ];
                const totalTableHeight = headerHeight + (tests.length * rowHeight);

                // Draw outer border
                doc.rect(tableLeft2, currentY, tableWidth2, totalTableHeight)
                    .strokeColor('#D4AF37')
                    .lineWidth(1)
                    .stroke();

                // Draw header background
                doc.rect(tableLeft2, currentY, col1Width, headerHeight)
                    .fillColor('#1a4d7a')
                    .fill();
                doc.rect(tableLeft2 + col1Width, currentY, col2Width, headerHeight)
                    .fillColor('#1a4d7a')
                    .fill();

                // Draw vertical separator between columns
                doc.moveTo(tableLeft2 + col1Width, currentY)
                    .lineTo(tableLeft2 + col1Width, currentY + totalTableHeight)
                    .strokeColor('#D4AF37')
                    .lineWidth(0.5)
                    .stroke();

                // Header text - centered in columns
                doc.fontSize(11)
                    .fillColor('#FFFFFF')
                    .font('Helvetica-Bold')
                    .text('TEST DESCRIPTION', tableLeft2, currentY + 10, { align: 'center', width: col1Width });
                doc.text('RESULT', tableLeft2 + col1Width, currentY + 10, { align: 'center', width: col2Width });

                // Draw horizontal line below header
                doc.moveTo(tableLeft2, currentY + headerHeight)
                    .lineTo(tableLeft2 + tableWidth2, currentY + headerHeight)
                    .strokeColor('#D4AF37')
                    .lineWidth(0.5)
                    .stroke();

                // Test rows
                doc.fontSize(10).fillColor('#000000').font('Helvetica');
                tests.forEach(([test, result], index) => {
                    const rowY = currentY + headerHeight + (index * rowHeight);

                    // Draw horizontal line between rows
                    if (index < tests.length - 1) {
                        doc.moveTo(tableLeft2, rowY + rowHeight)
                            .lineTo(tableLeft2 + tableWidth2, rowY + rowHeight)
                            .strokeColor('#D4AF37')
                            .lineWidth(0.5)
                            .stroke();
                    }

                    doc.text(test, tableLeft2 + 10, rowY + 10, { width: col1Width - 20 });
                    doc.text(result, tableLeft2 + col1Width + 10, rowY + 10, { width: col2Width - 20 });
                });

                // Footer - calculate position to avoid overlap
                const tableEndY = currentY + totalTableHeight;
                const footerY2 = Math.max(tableEndY + 40, 650);
                let footerX2 = 50;

                // Authorized Signature - positioned above footer logos
                // doc.fontSize(10)
                //     .fillColor('#808080')
                //     .font('Helvetica-Oblique')
                //     .text('Authorized Signature', tableLeft2, footerY2 - 30);

                if (this.drawImageIfSupported(doc, isoPath, footerX2, footerY2, { width: 60, height: 60 })) {
                    footerX2 += 80;
                }

                if (this.drawImageIfSupported(doc, cdscoPath, footerX2, footerY2, { width: 60, height: 60 })) {
                    footerX2 += 80;
                }

                // ========== PAGE 3: SAMPLE ACCOUNTABILITY ==========
                doc.addPage();

                // Header with TRANSCELL logo at top center
                currentY = 10;
                const accountabilityLogoRendered = this.drawImageIfSupported(doc, logoPath, pageCenter - 75, currentY, { width: 150, height: 60 });
                if (accountabilityLogoRendered) {
                    currentY += 75;
                } else {
                    doc.fontSize(16)
                        .fillColor('#1a4d7a')
                        .font('Helvetica-Bold')
                        .text('TRANSCELL BIOSCIENCES', pageCenter, currentY, { align: 'center' });
                    currentY += 30;
                }

                // Title - properly centered
                const contentWidth3 = 495.28; // A4 width (595.28) - left margin (50) - right margin (50)
                const contentLeft3 = 50; // Left margin
                
                doc.fontSize(20)
                    .fillColor('#333333')
                    .font('Helvetica-Bold')
                    .text('Sample Accountability', contentLeft3, currentY, { align: 'center', width: contentWidth3 });

                currentY += 50;

                // Information table with borders - centered (matching screening style)
                const tableWidth3 = 450;
                const tableLeft3 = pageCenter - (tableWidth3 / 2);
                const labelWidth3 = 250;
                const valueWidth3 = 200;
                const valueLeft3 = tableLeft3 + labelWidth3 + 10;
                const lineHeight3 = 32;

                doc.fontSize(10).fillColor('#000000');

                const infoData3 = [
                    ['MOTHER NAME:', leadData.mother_name || 'N/A'],
                    ['UNIQUE ID:', leadData.client_unique_id || 'N/A'],
                    ['Delivery Hospital Name:', data.sample_collection?.hospital_name || 'N/A'],
                    ['Date of Delivery:', this.formatDate(data.sample_collection?.date_of_delivery || '')],
                    ['Time of Delivery:', data.sample_collection?.time_of_delivery || 'N/A'],
                    ['Sample Received Date:', this.formatDate(data.sample_received_date || '')],
                    ['Sample Processed Date:', this.formatDate(data.sample_processed_date)],
                    ['Collected Cord Blood Volume:', `${data.technical_processing.collected_volume}ML` || 'N/A'],
                    ['Final Storage Product Volume including Cryoprotectant:', `${data.technical_processing.final_storage_volume} ML` || 'N/A'],
                    ['Product Storage Plan:', data.technical_processing.storage_plan || 'N/A'],
                    ['Total Cell Count in Product /uL:', data.technical_processing.total_cell_count || 'N/A'],
                    ['Absolute CD 34+ Cell Count in Product /uL:', data.technical_processing.cd34_cell_count || 'N/A'],
                    ['CD 34+ Cell Viability in Product:', `${data.technical_processing.cd34_viability}%` || 'N/A'],
                    ['Product Cryopreservation Date:', this.formatDate(data.technical_processing.cryopreservation_date)],
                    ['Product Cryopreservation Tank No.:', data.technical_processing.storage_tank_no || 'N/A'],
                    ['Product Cryopreservation Quadrant No.:', data.technical_processing.storage_quadrant_no || 'N/A'],
                    ['Product Cryopreservation Frame No.:', data.technical_processing.storage_frame_no || 'N/A'],
                    ['Product Cryopreservation Slot No.:', data.technical_processing.storage_slot_no || 'N/A'],
                    ['Product Cryopreservation Ending Date:', data.technical_processing.cryopreservation_expiry || 'Life Time Of The Baby'],
                ];

                // Draw table with borders (same style as screening)
                const tableStartY3 = currentY - 5;
                const tableHeight3 = infoData3.length * lineHeight3;
                
                // Draw outer border
                doc.rect(tableLeft3, tableStartY3, tableWidth3, tableHeight3)
                    .strokeColor('#D4AF37')
                    .lineWidth(1)
                    .stroke();

                // Draw vertical line between columns (once, outside loop)
                doc.moveTo(tableLeft3 + labelWidth3 + 5, tableStartY3)
                    .lineTo(tableLeft3 + labelWidth3 + 5, tableStartY3 + tableHeight3)
                    .strokeColor('#D4AF37')
                    .lineWidth(0.5)
                    .stroke();

                infoData3.forEach(([label, value], index) => {
                    const rowY = currentY;
                    
                    // Draw horizontal line between rows
                    if (index > 0) {
                        doc.moveTo(tableLeft3, rowY - 5)
                            .lineTo(tableLeft3 + tableWidth3, rowY - 5)
                            .strokeColor('#D4AF37')
                            .lineWidth(0.5)
                            .stroke();
                    }

                    doc.text(label, tableLeft3 + 5, rowY + 5, { width: labelWidth3 - 10 });
                    doc.text(value, valueLeft3, rowY + 5, { width: valueWidth3 - 10 });
                    currentY += lineHeight3;
                });

                // Footer - calculate position to avoid overlap
                const tableEndY3 = currentY;
                const footerY3 = Math.max(tableEndY3 + 40, 650);
                let footerX3 = 50;

                // Authorized Signature - positioned above footer logos
                // doc.fontSize(10)
                //     .fillColor('#808080')
                //     .font('Helvetica-Oblique')
                //     .text('Authorized Signature', tableLeft3, footerY3 - 30);

                if (this.drawImageIfSupported(doc, isoPath, footerX3, footerY3, { width: 60, height: 60 })) {
                    footerX3 += 80;
                }

                if (this.drawImageIfSupported(doc, cdscoPath, footerX3, footerY3, { width: 60, height: 60 })) {
                    footerX3 += 80;
                }

                doc.end();
            } catch (error) {
                reject(error);
            }
        });
    }
}

export default ReportService;

