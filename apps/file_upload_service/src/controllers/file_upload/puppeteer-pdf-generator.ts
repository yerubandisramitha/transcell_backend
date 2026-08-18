// Try to import puppeteer, fallback to basic PDF if not available
let puppeteer: any;
try {
    puppeteer = require('puppeteer');
} catch (err) {
    console.warn('Puppeteer not available, will use fallback PDF generation');
    puppeteer = null;
}
import {
    SalesExecutive, getOne } from '@transcell-backend/shared-utils';

const fs = require('fs');
const path = require('path');

export class PuppeteerPDFGenerator {
    async generateClientAgreementPDF(lead: any): Promise<Buffer> {
        if (!puppeteer) {
            return this.generateFallbackPDF(lead);
        }

        try {
            const { PDFDocument } = require('pdf-lib');

            const browser = await puppeteer.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox']
            });

            const { html, upperRightLogoDataUri, lowerRightLogoDataUri } = await this.generateAgreementHTML(lead);

            const commonOptions = {
                format: 'A4' as const,
                printBackground: true,
                margin: { top: '28mm', right: '15mm', bottom: '20mm', left: '15mm' },
                displayHeaderFooter: true,
            };

            // PDF 1: text-only header/footer — page 1 will have no logos
            const tab1 = await browser.newPage();
            await tab1.setContent(html, { waitUntil: 'domcontentloaded', timeout: 0 });
            const pdf1Buffer = await tab1.pdf({
                ...commonOptions,
                headerTemplate: `
                    <div style="width:100%;text-align:center;font-size:10px;color:#666;padding-top:8px;box-sizing:border-box;">
                        Scell Care - Client Agreement
                    </div>`,
                footerTemplate: `
                    <div style="width:100%;text-align:center;font-size:8px;color:#666;padding-bottom:8px;box-sizing:border-box;">
                        Page <span class="pageNumber"></span> of <span class="totalPages"></span>
                    </div>`
            });

            // PDF 2: logo header/footer — pages 2+ will have logos
            const tab2 = await browser.newPage();
            await tab2.setContent(html, { waitUntil: 'domcontentloaded', timeout: 0 });
            const pdf2Buffer = await tab2.pdf({
                ...commonOptions,
                headerTemplate: `
                    <div style="width:100%;position:relative;display:flex;align-items:center;box-sizing:border-box;height:100%;padding:6px 0 0 0;">
                        <div style="position:absolute;left:0;right:0;text-align:center;font-size:10px;color:#666;">Scell Care - Client Agreement</div>
                        <div style="margin-left:auto;padding-right:15mm;">
                            <img src="${upperRightLogoDataUri}" style="width:85px;height:85px;object-fit:contain;display:block;" />
                        </div>
                    </div>`,
                footerTemplate: `
                    <div style="width:100%;position:relative;display:flex;align-items:center;box-sizing:border-box;height:100%;padding:0 0 6px 0;">
                        <div style="position:absolute;left:0;right:0;text-align:center;font-size:8px;color:#666;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
                        <div style="margin-left:auto;padding-right:15mm;">
                            <img src="${lowerRightLogoDataUri}" style="width:65px;height:65px;object-fit:contain;display:block;" />
                        </div>
                    </div>`
            });

            await browser.close();

            // Merge: page 1 from pdf1 (no logos) + pages 2+ from pdf2 (with logos)
            const doc1 = await PDFDocument.load(pdf1Buffer);
            const doc2 = await PDFDocument.load(pdf2Buffer);
            const merged = await PDFDocument.create();

            const [coverPage] = await merged.copyPages(doc1, [0]);
            merged.addPage(coverPage);

            const totalPages = doc2.getPageCount();
            if (totalPages > 1) {
                const indices = Array.from({ length: totalPages - 1 }, (_, i) => i + 1);
                const rest = await merged.copyPages(doc2, indices);
                for (const p of rest) merged.addPage(p);
            }

            const mergedBytes = await merged.save();
            return Buffer.from(mergedBytes);
        } catch (err) {
            console.error('Error generating PDF with Puppeteer:', err);
            throw new Error('Failed to generate PDF');
        }
    }

    async generateProductAccountabilityRecordPDF(record: any): Promise<Buffer> {
        if (!puppeteer) {
            return this.generateFallbackPDF(record);
        }

        try {
            const browser = await puppeteer.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox']
            });

            const page = await browser.newPage();
            const html = this.generateProductAccountabilityRecordHTML(record);

            await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 0 });

            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '12mm',
                    right: '12mm',
                    bottom: '12mm',
                    left: '12mm'
                }
            });

            await browser.close();
            return Buffer.from(pdfBuffer);
        } catch (err) {
            console.error('Error generating Product Accountability Record PDF with Puppeteer:', err);
            throw new Error('Failed to generate PDF');
        }
    }

    async generateCombinedReportPDF(reportData: any, leadData: any): Promise<Buffer> {
        if (!puppeteer) {
            throw new Error('Puppeteer is not available');
        }

        try {
            const browser = await puppeteer.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox']
            });

            const page = await browser.newPage();
            const html = this.generateCombinedReportHTML(reportData, leadData);

            await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 0 });

            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '0mm',
                    right: '0mm',
                    bottom: '0mm',
                    left: '0mm'
                }
            });

            await browser.close();
            return Buffer.from(pdfBuffer);
        } catch (err) {
            console.error('Error generating Combined Report PDF with Puppeteer:', err);
            throw new Error('Failed to generate PDF');
        }
    }

    private async generateAgreementHTML(lead: any): Promise<{ html: string, upperRightLogoDataUri: string, lowerRightLogoDataUri: string }> {
        const clientParty = lead.agreement_client_party || {};
        const mother = lead.agreement_mother_details || {};
        const father = lead.agreement_father_details || {};
        const health = lead.agreement_health_questionnaire || {};
        const signatures = lead.agreement_signatures || {};
        const delivery = lead.agreement_delivery_details || {};
        
        const address = lead.address || {};
        const fullResidenceAddress = [
            address.street_no,
            address.block,
            address.area,
            address.city,
            address.state,
            address.postal_code
        ].filter(val => val && String(val).trim()).join(', ') || clientParty.residence || 'N/A';

        const salesExecutiveData: any = await getOne(SalesExecutive, { id: lead.assigned_sales_executive });

        // Convert background images to base64

        const assetsBasePath = path.join(__dirname, '../../assets');

        const toDataUri = (filename: string) => {
            const full = path.join(assetsBasePath, filename);
            const ext = (path.extname(full) || '').toLowerCase();
            const mime = ext === '.png' ? 'image/png' : 'application/octet-stream';
            const b64 = fs.readFileSync(full).toString('base64');
            return `data:${mime};base64,${b64}`;
        };

        // // const upperLeftLogoPath = path.join(assetsBasePath, 'cdsco.png');
        // const upperRightLogoPath = toDataUri( 'upperRightLogo.png');
        // // const lowerLeftLogoPath = path.join(assetsBasePath, 'iso9001.png');
        // // const lowerRightLogoPath = path.join(assetsBasePath, 'lowerRightLogo.png');
        // const lowerRightLogoPath = toDataUri( 'roundSeal.png');
        // const  agreementImage1 = toDataUri('agreementImage1.png');
        // const  agreementImage2 = toDataUri('agreementImage2.png');




        // // const upperLeftLogoBase64 = fs.readFileSync(upperLeftLogoPath).toString('base64');
        // const upperRightLogoDataUri = fs.readFileSync(upperRightLogoPath).toString('base64');
        // // const lowerLeftLogoBase64 = fs.readFileSync(lowerLeftLogoPath).toString('base64');
        // const lowerRightLogoDataUri = fs.readFileSync(lowerRightLogoPath).toString('base64');

        // const agreementImage1DataUri = fs.readFileSync(agreementImage1).toString('base64');
        // const agreementImage2DataUri = fs.readFileSync(agreementImage2).toString('base64');

        // const upperLeftLogoPath = path.join(assetsBasePath, 'cdsco.png');
        const upperRightLogoDataUri = toDataUri( 'upperRightLogo.png');
        const lowerRightLogoDataUri = toDataUri( 'roundSeal.png');
        const  agreementImage1DataUri = toDataUri('agreementImage1.png');


        const html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Client Agreement - Scell Care</title>
            <style>
                @page {
                    margin: 28mm 15mm 20mm 15mm;
                }

                @page :first {
                    margin-top: 15mm;
                    margin-bottom: 0mm;
                }
                
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                
                body {
                    font-family: 'Times New Roman', Times, serif;
                    line-height: 1.6;
                    color: #1a1a1a;
                    background: #fff;
                    font-size: 12px;
                }
                
                .container {
                    max-width: 100%;
                    margin: 0;
                }
                
                .header {
                    text-align: center;
                    margin-bottom: 20px;
                    padding: 35px 20px;
                    background: #f0f9ff;
                    color: #1e40af;
                    border: 3px solid #8b0000;
                    border-radius: 8px;
                    position: relative;
                    overflow: hidden;
                    box-shadow: 0 4px 16px rgba(139, 0, 0, 0.15);
                }
                
                .logo {
                    width: 160px;
                    height: 80px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    position: relative;
                    z-index: 1;
                }
                
                .logo img {
                    max-width: 100%;
                    max-height: 100%;
                    object-fit: contain;
                    filter: brightness(1.1) contrast(1.1);
                }
                
                .company-tagline {
                    font-size: 14px;
                    font-weight: 300;
                    letter-spacing: 1px;
                    margin-bottom: 8px;
                    opacity: 0.9;
                    position: relative;
                    z-index: 1;
                }
                
                h1 {
                    font-size: 36px;
                    margin-bottom: 8px;
                    font-weight: 700;
                    letter-spacing: 1.5px;
                    position: relative;
                    z-index: 1;
                    color: #8b0000;
                    text-transform: uppercase;
                    border-bottom: 2px solid #8b0000;
                    padding-bottom: 10px;
                    display: inline-block;
                }
                
                .subtitle {
                    font-size: 20px;
                    color: #2c3e50;
                    font-weight: 500;
                    position: relative;
                    z-index: 1;
                    letter-spacing: 0.8px;
                    font-style: italic;
                }
                
                .section {
                    margin-bottom: 12px;
                    padding: 15px;
                    border: 1px solid #8b0000;
                    border-radius: 12px;
                    background: #f0f9ff;
                    box-shadow: 0 4px 12px rgba(139, 0, 0, 0.15);
                    transition: all 0.3s ease;
                }
                
                .section-title {
                    font-size: 18px;
                    font-weight: 700;
                    color: #2c3e50;
                    margin-bottom: 8px;
                    padding-bottom: 6px;
                    border-bottom: 2px solid #8b0000;
                    letter-spacing: 0.5px;
                    text-transform: uppercase;
                    position: relative;
                }
                
                .section-title::after {
                    content: '';
                    position: absolute;
                    bottom: -3px;
                    left: 0;
                    width: 60px;
                    height: 3px;
                    background: #8b0000;
                    border-radius: 2px;
                }
                
                .form-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 12px;
                    margin-bottom: 12px;
                }
                
                .form-group {
                    margin-bottom: 12px;
                }
                
                .form-group.full-width {
                    grid-column: 1 / -1;
                }
                
                label {
                    display: block;
                    font-weight: 600;
                    margin-bottom: 6px;
                    color: #2c3e50;
                    font-size: 13px;
                    letter-spacing: 0.3px;
                }
                
                .value {
                    padding: 8px 12px;
                    background: white;
                    border-radius: 8px;
                    min-height: 20px;
                    font-size: 13px;
                    color: #2c3e50;
                    box-shadow: 0 1px 2px rgba(30, 64, 175, 0.1);
                    transition: all 0.2s ease;
                }
                
                .memorandum-section {
                    background: white;
                    border: 3px solid #8b0000;
                    border-radius: 16px;
                    padding: 30px;
                    margin: 30px 0;
                    box-shadow: 0 8px 24px rgba(139, 0, 0, 0.15);
                    position: relative;
                }
                
                .memorandum-section::before {
                    content: '';
                    position: absolute;
                    top: -2px;
                    left: -2px;
                    right: -2px;
                    bottom: -2px;
                    background: linear-gradient(45deg, #8b0000, #2c3e50, #8b0000, #2c3e50);
                    border-radius: 16px;
                    z-index: -1;
                }
                
                .memorandum-header {
                    text-align: center;
                    margin-bottom: 15px;
                }
                
                .memorandum-title {
                    font-size: 24px;
                    font-weight: 800;
                    color: #2c3e50;
                    margin-bottom: 12px;
                    letter-spacing: 1.2px;
                    text-transform: uppercase;
                }
                
                .agreement-parties {
                    background: white;
                    padding: 15px;
                    border-radius: 6px;
                    margin: 15px 0;
                    border-left: 3px solid #8b0000;
                    border: 1px solid #8b0000;
                }
                
                .clause-section {
                    margin: 15px 0;
                    padding: 12px 0;
                    border-bottom: 1px solid #8b0000;
                }
                
                .clause-section:last-child {
                    border-bottom: none;
                }
                
                .clause-title {
                    font-size: 16px;
                    font-weight: 600;
                    color: #2c3e50;
                    margin-bottom: 8px;
                    letter-spacing: 0.2px;
                }
                
                .clause-content {
                    text-align: justify;
                    line-height: 1.5;
                    color: #2c3e50;
                    font-size: 11px;
                    background: #f0f9ff;
                    padding: 10px;
                    border: 1px solid #bae6fd;
                    border-radius: 6px;
                }
                
                .signature-section {
                    margin-top: 20px;
                    padding: 20px;
                    background: #f0f9ff;
                    border: 2px solid #8b0000;
                    border-radius: 10px;
                    box-shadow: 0 2px 6px rgba(0,0,0,0.1);
                }
                
                .signature-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 20px;
                    margin-top: 15px;
                }
                
                .signature-box {
                    text-align: center;
                }
                
                .signature-line {
                    /* Keep spacing/alignment, remove background and red line */
                    height: 50px;
                    margin: 15px 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-style: italic;
                    color: #2c3e50;
                    font-size: 13px;
                    background: transparent;
                }
                
                .contact-details {
                    background: #f0f9ff;
                    color: #2c3e50;
                    padding: 35px;
                    border-radius: 16px;
                    margin-top: 30px;
                    box-shadow: 0 12px 32px rgba(139, 0, 0, 0.25);
                    position: relative;
                    overflow: hidden;
                    border: 2px solid #8b0000;
                }
                
                .contact-details::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="contact-grid" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1" fill="rgba(255,255,255,0.1)"/></pattern></defs><rect width="100" height="100" fill="url(%23contact-grid)"/></svg>') repeat;
                    opacity: 0.4;
                }
                
                .contact-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 20px;
                    margin-top: 15px;
                }
                
                .contact-item h4 {
                    margin-bottom: 8px;
                    font-size: 14px;
                    font-weight: 600;
                    letter-spacing: 0.3px;
                    color: #2c3e50;
                }
                
                .contact-item p {
                    margin-bottom: 5px;
                    font-size: 11px;
                    line-height: 1.4;
                    color: #2c3e50;
                }
                
                .health-questionnaire {
                    background: #f0f9ff;
                    border: 1px solid #8b0000;
                    border-radius: 6px;
                    padding: 12px;
                }
                
                .health-item {
                    margin-bottom: 6px;
                    padding: 6px;
                    background: white;
                    border-radius: 4px;
                    display: flex;
                    align-items: center;
                    box-shadow: 0 1px 2px rgba(30, 64, 175, 0.1);
                }
                
                .health-label {
                    font-weight: 600;
                    margin-right: 8px;
                    flex: 1;
                    font-size: 11px;
                }
                
                .health-answer {
                    padding: 3px 6px;
                    background: ${health.feeling_healthy_today === 'yes' ? '#1e40af' : '#dc2626'};
                    color: white;
                    border-radius: 4px;
                    font-weight: 600;
                    text-transform: uppercase;
                    font-size: 9px;
                    letter-spacing: 0.3px;
                }
                
                .page-break {
                    page-break-before: always;
                }
                
                /* Agreement Page 2: Date of Delivery, Kit Box No, Executive Name (centered, simple border) */
                .agreement-page2-section {
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-height: 100vh;
                    min-height: 100dvh;
                    padding: 40px 20px;
                    box-sizing: border-box;
                }
                .agreement-page2-fields-frame {
                    max-width: 480px;
                    width: 100%;
                    padding: 48px 56px;
                    position: relative;
                    background: white;
                    border: 1px solid #ccc;
                    border-radius: 8px;
                }
                .agreement-field-row {
                    display: flex;
                    align-items: flex-end;
                    margin-bottom: 28px;
                    gap: 12px;
                }
                .agreement-field-row:last-child {
                    margin-bottom: 0;
                }
                .agreement-field-label {
                    font-family: Arial, Helvetica, sans-serif;
                    font-size: 14px;
                    color: #000;
                    white-space: nowrap;
                    flex-shrink: 0;
                }
                .agreement-field-underline {
                    flex: 1;
                    min-width: 180px;
                    border-bottom: 1px solid #333;
                    padding-bottom: 4px;
                    font-size: 13px;
                    color: #000;
                    font-family: Arial, Helvetica, sans-serif;
                }
                
                .footer {
                    text-align: center;
                    margin-top: 35px;
                    padding: 20px;
                    border-top: 3px solid #8b0000;
                    color: #2c3e50;
                    font-size: 11px;
                    background: white;
                    border-radius: 8px 8px 0 0;
                    position: relative;
                }
                
                .footer::before {
                    content: '';
                    position: absolute;
                    top: -3px;
                    left: 50%;
                    transform: translateX(-50%);
                    width: 100px;
                    height: 3px;
                    background: #8b0000;
                    border-radius: 2px;
                }
                
                .consent-section {
                    background: white;
                    border: 1px solid #8b0000;
                    border-radius: 6px;
                    padding: 15px;
                    margin: 15px 0;
                    box-shadow: 0 4px 12px rgba(139, 0, 0, 0.15);
                }
                
                .privacy-section {
                    background: white;
                    border: 1px solid #8b0000;
                    border-radius: 6px;
                    padding: 15px;
                    margin: 15px 0;
                    box-shadow: 0 4px 12px rgba(139, 0, 0, 0.15);
                }
                
                .prose-content {
                    text-align: justify;
                    line-height: 1.5;
                    color: #2c3e50;
                    font-size: 11px;
                }
                
                .prose-content p {
                    margin-bottom: 8px;
                }
                
                .prose-content ol {
                    margin: 12px 0;
                    padding-left: 20px;
                }
                
                .prose-content li {
                    margin-bottom: 6px;
                }
                
                
                @media print {
                    .section {
                        page-break-inside: avoid;
                    }
                    
                    .memorandum-section {
                        page-break-inside: avoid;
                    }
                    
                    .signature-section {
                        page-break-inside: avoid;
                    }
                    
                    /* Prevent section headings from breaking from their content */
                .consent-section,
                .privacy-section {
                    page-break-inside: avoid;
                }
                
                .consent-section h2,
                .privacy-section h2 {
                    page-break-after: avoid;
                    page-break-inside: avoid;
                }
                
                /* Enhanced page break handling for content sections */
                    .clause-section {
                        page-break-inside: avoid;
                        page-break-after: auto;
                    }
                    
                    .clause-content {
                        page-break-inside: avoid;
                    }
                    
                    .prose-content {
                        page-break-inside: avoid;
                    }
                    
                    /* Prevent list items from breaking across pages */
                    .clause-section ol,
                    .clause-section ul,
                    .prose-content ol,
                    .prose-content ul {
                        page-break-inside: avoid;
                    }
                    
                    .clause-section li,
                    .prose-content li {
                        page-break-inside: avoid;
                        page-break-after: auto;
                    }
                    
                    /* Prevent paragraphs from breaking in the middle */
                    .clause-section p,
                    .prose-content p {
                        page-break-inside: avoid;
                        orphans: 3;
                        widows: 3;
                    }
                    
                    /* Prevent signature boxes from breaking */
                    .signature-box {
                        page-break-inside: avoid;
                    }
                    
                    /* Prevent content boxes from breaking */
                    div[style*="background"] {
                        page-break-inside: avoid;
                    }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <!-- Header Section with Very Big Image -->
                <div class="header-section" style="text-align: center; padding: 30px 20px 0 20px; background: white; position: relative; min-height: 900px; display: flex; flex-direction: column; justify-content: flex-start; align-items: center;">
                    <!-- Very Big Center Image -->
                    <div style="margin: 0 auto;">
                        <img src="${agreementImage1DataUri}" alt="Transcell Logo" style="width: 450px; height: 450px; object-fit: contain; display: block; margin: 0 auto;" />
                    </div>

                    <!-- Name / Unique ID / Executive table -->
                    <div style="margin-top: 12px; width: 420px;">
                        <table style="width:100%; border-collapse: collapse; border: 2px solid #2c3e50; border-radius: 8px; overflow: hidden; font-family: 'Times New Roman', Times, serif;">
                            <tr style="background: #1a3a5c;">
                                <th colspan="2" style="padding: 10px 14px; text-align: center; font-size: 13px; font-weight: 700; color: #ffffff; letter-spacing: 0.5px;">Client Details</th>
                            </tr>
                            <tr style="background: #f0f9ff;">
                                <td style="padding: 9px 14px; font-size: 12px; font-weight: 700; color: #1a3a5c; border: 1px solid #c8dae8; width: 40%;">Name</td>
                                <td style="padding: 9px 14px; font-size: 12px; color: #111111; border: 1px solid #c8dae8;">${mother.client_name + ' ' + (mother.surname || '') || clientParty.client_full_name || ''}</td>
                            </tr>
                            <tr style="background: #ffffff;">
                                <td style="padding: 9px 14px; font-size: 12px; font-weight: 700; color: #1a3a5c; border: 1px solid #c8dae8;">Unique ID</td>
                                <td style="padding: 9px 14px; font-size: 12px; color: #111111; border: 1px solid #c8dae8;">${lead.client_unique_id || ''}</td>
                            </tr>
                            <tr style="background: #f0f9ff;">
                                <td style="padding: 9px 14px; font-size: 12px; font-weight: 700; color: #1a3a5c; border: 1px solid #c8dae8;">Sales Executive Name</td>
                                <td style="padding: 9px 14px; font-size: 12px; color: #111111; border: 1px solid #c8dae8;">${salesExecutiveData?.full_name || (lead.assigned_sales_executive != null ? String(lead.assigned_sales_executive) : '')}</td>
                            </tr>
                        </table>
                    </div>

                    <!-- Website + Logo side by side -->
                    <div style="position: absolute; top: 10px; left: 20px; right: 20px; display: flex; align-items: center; justify-content: space-between;">
                        <p style="font-size: 12px; color: #2c3e50; margin: 0;">www.transcell.in</p>
                        <img src="${upperRightLogoDataUri}" style="width: 140px; height: 140px; object-fit: contain; display: block;" />
                    </div>
                    
                    <!-- Bottom Full-Width Trust Message Bar -->
                    <div style="position: absolute; bottom: 0; left: 0; width: 100%;">
                        <p style="font-size: 18px; font-weight: 600; color: white; background: #b22222; margin: 0; padding: 14px 0; text-align: center; border-top: 4px solid #1a4d7a;">
                            Your 'Trusted' Partner
                        </p>
                    </div>
                </div>

                <!-- Page Break -->
                <div class="page-break"></div>
                

                
                <!-- Third Page Header -->
                <div class="header-section" style="text-align: center; padding: 25px 20px; background: white;">
                    <!-- Centered Header Text -->
                    <div style="text-align: center;">
                        <h1 style="font-size: 32px; font-weight: 700; color: #2c3e50; margin: 0 0 10px 0; text-align: center;">INDIVIDUAL ACCOUNT</h1>
                        <h2 style="font-size: 26px; font-weight: 600; color: #2c3e50; margin: 0 0 5px 0; text-align: center;">CLIENT INFORMATION & HEALTH QUESTIONNAIRE</h2>
                        <p style="font-size: 18px; font-weight: 600; color: #8b0000; margin: 0; text-transform: uppercase; text-align: center;">(ALL INFORMATION IS STRICTLY CONFIDENTIAL)</p>
                    </div>
                </div>

                <!-- Agreement Information -->
                <div class="section">
                    <h2 class="section-title">Agreement Information</h2>
                    <div class="form-group">
                        <label>Agreement Date</label>
                        <div class="value">${lead.agreement_date || 'N/A'}</div>
                    </div>
                </div>

                <!-- Client Party Information -->
                <div class="section">
                    <h2 class="section-title">Client Party Information</h2>
                    <div class="form-grid">
                        <div class="form-group">
                            <label>Client Title</label>
                            <div class="value">${clientParty.client_title || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Client Full Name</label>
                            <div class="value">${clientParty.client_full_name || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Relation Title</label>
                            <div class="value">${clientParty.relation_title || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Relation Name</label>
                            <div class="value">${clientParty.relation_name || 'N/A'}</div>
                        </div>
                        <div class="form-group full-width">
                            <label>Residence</label>
                            <div class="value">${fullResidenceAddress}</div>
                        </div>
                        <div class="form-group">
                            <label>City</label>
                            <div class="value">${clientParty.city || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>State</label>
                            <div class="value">${clientParty.state || 'N/A'}</div>
                        </div>
                    </div>
                </div>

                <!-- Mother's Information -->
                <div class="section">
                    <h2 class="section-title">Mother's Information</h2>
                    <div class="form-grid">
                        <div class="form-group">
                            <label>Client Name</label>
                            <div class="value">${mother.client_name || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Surname</label>
                            <div class="value">${mother.surname || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Expected Delivery Date</label>
                            <div class="value">${mother.expected_delivery_date || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Occupation</label>
                            <div class="value">${mother.occupation || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Telephone (Res)</label>
                            <div class="value">${mother.telephone_res || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Work Phone</label>
                            <div class="value">${mother.work_phone || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Cell Phone 1</label>
                            <div class="value">${mother.cell_phone_1 || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Cell Phone 2</label>
                            <div class="value">${mother.cell_phone_2 || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Email 1</label>
                            <div class="value">${mother.email_1 || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Email 2</label>
                            <div class="value">${mother.email_2 || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Scheduled Cesarean</label>
                            <div class="value">${mother.scheduled_cesarean || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Multiple Births</label>
                            <div class="value">${mother.multiple_births || 'N/A'}</div>
                        </div>
                        <div class="form-group full-width">
                            <label>Permanent Address</label>
                            <div class="value" style="font-size: 11px; line-height: 1.4;">
                                ${mother.permanent_address && typeof mother.permanent_address === 'object' ?
                Object.entries(mother.permanent_address as Record<string, string>)
                    .filter(([key, value]) => value && value.trim())
                    .map(([key, value]) => {
                        const labels: Record<string, string> = {
                            'street_no': 'Street No.',
                            'block': 'Block',
                            'area': 'Area',
                            'city': 'City',
                            'state': 'State',
                            'postal_code': 'Postal Code'
                        };
                        return `${labels[key] || key}: ${value}`;
                    })
                    .join('<br>') :
                mother.permanent_address || 'N/A'
            }
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Father's Information -->
                <div class="section">
                    <h2 class="section-title">Father's Information</h2>
                    <div class="form-grid">
                        <div class="form-group">
                            <label>First Name</label>
                            <div class="value">${father.first_name || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Middle Name</label>
                            <div class="value">${father.middle_name || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Surname</label>
                            <div class="value">${father.surname || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Occupation</label>
                            <div class="value">${father.occupation || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Telephone (Res)</label>
                            <div class="value">${father.telephone_res || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Work Phone</label>
                            <div class="value">${father.work_phone || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Cell Phone</label>
                            <div class="value">${father.cell_phone || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Email 1</label>
                            <div class="value">${father.email_1 || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Email 2</label>
                            <div class="value">${father.email_2 || 'N/A'}</div>
                        </div>
                    </div>
                </div>

                <!-- Delivery Information -->
                <div class="section">
                    <h2 class="section-title">Delivery Information</h2>
                    <div class="form-grid">
                        <div class="form-group">
                            <label>Hospital Name</label>
                            <div class="value">${delivery.hospital_name || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Hospital Location</label>
                            <div class="value">${delivery.hospital_location || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Contact Number</label>
                            <div class="value">${delivery.contact_no || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Doctor Name</label>
                            <div class="value">${delivery.doctor_name || 'N/A'}</div>
                        </div>
                        <div class="form-group">
                            <label>Doctor Phone</label>
                            <div class="value">${delivery.doctor_phone || 'N/A'}</div>
                        </div>
                    </div>
                </div>

                <!-- Health Questionnaire -->
                <div class="section health-questionnaire">
                    <h2 class="section-title">Health Questionnaire</h2>
                    <div class="health-item">
                        <span class="health-label">Feeling healthy today?</span>
                        <span class="health-answer">${health.feeling_healthy_today || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Complications this pregnancy?</span>
                        <span class="health-answer">${health.complications_this_pregnancy || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Complications other pregnancy?</span>
                        <span class="health-answer">${health.complications_other_pregnancy || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Prior health issues?</span>
                        <span class="health-answer">${health.prior_health_issues || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Maternal medications?</span>
                        <span class="health-answer">${health.maternal_medications || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Donor conception?</span>
                        <span class="health-answer">${health.donor_conception || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Previous cord blood attempt?</span>
                        <span class="health-answer">${health.previous_cord_blood_attempt || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Received growth hormones?</span>
                        <span class="health-answer">${health.received_growth_hormones || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Aware of cord stem cell?</span>
                        <span class="health-answer">${health.aware_of_cord_stem_cell || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Blood disorder?</span>
                        <span class="health-answer">${health.blood_disorder || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Seizures?</span>
                        <span class="health-answer">${health.seizures || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Malaria rabies?</span>
                        <span class="health-answer">${health.malaria_rabies || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Blood donor refused?</span>
                        <span class="health-answer">${health.blood_donor_refused || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Infections or surgery?</span>
                        <span class="health-answer">${health.infections_or_surgery || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">Hepatitis jaundice?</span>
                        <span class="health-answer">${health.hepatitis_jaundice || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">HLA typed?</span>
                        <span class="health-answer">${health.hla_typed || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">HIV test?</span>
                        <span class="health-answer">${health.hiv_test || 'N/A'}</span>
                    </div>
                    <div class="health-item">
                        <span class="health-label">AIDS complications?</span>
                        <span class="health-answer">${health.aids_complications || 'N/A'}</span>
                    </div>
                    ${health.explanations ? `
                    <div class="form-group full-width" style="margin-top: 20px;">
                        <label>Explanations</label>
                        <div class="value">${health.explanations}</div>
                    </div>
                    ` : ''}
                </div>

                <!-- Signatures -->
                <div class="signature-section">
                    <h2 class="section-title">Signatures</h2>
                    <div class="signature-grid">
                        <div class="signature-box">
                            <h3>Mother's Signature</h3>
                            <div class="signature-line">
                                ${signatures.mother_signature ? `<img src="${signatures.mother_signature}" alt="Mother's Signature" style="max-width: 200px; max-height: 80px; border: none; background: transparent;" />` : 'Signature'}
                            </div>
                            <p><strong>Name:</strong> ${signatures.mother_name || 'N/A'}</p>
                            <p><strong>Date:</strong> ${signatures.mother_signature_date || 'N/A'}</p>
                        </div>
                        <div class="signature-box">
                            <h3>Father's Signature</h3>
                            <div class="signature-line">
                                ${signatures.father_signature ? `<img src="${signatures.father_signature}" alt="Father's Signature" style="max-width: 200px; max-height: 80px; border: none; background: transparent;" />` : 'Signature'}
                            </div>
                            <p><strong>Name:</strong> ${signatures.father_name || 'N/A'}</p>
                            <p><strong>Date:</strong> ${signatures.father_signature_date || 'N/A'}</p>
                        </div>
                    </div>
                </div>

                <!-- Scell Care Memorandum Section -->
                <div class="memorandum-section">
                    <div class="memorandum-header">
                        <h2 class="memorandum-title">SCELL CARE - MEMORANDUM OF AGREEMENT</h2>
                        <p style="text-align: center; font-style: italic; color: #6b7280; margin-bottom: 20px;">
                            Comprehensive Stem Cell Banking Service Agreement
                        </p>
                    </div>

                    <div class="agreement-parties">
                        <p style="font-weight: 600; margin-bottom: 15px; font-size: 16px;">THIS AGREEMENT is entered into on: <strong>${lead.agreement_date || 'N/A'}</strong></p>
                        
                        <p style="font-weight: 600; margin-bottom: 10px;">BY AND BETWEEN:</p>
                        
                        <p style="margin-bottom: 15px; line-height: 1.6;">
                            <strong>I)</strong> Transcell Biosciences Private Limited, a company incorporated under the Companies Act, 1956, 
                            having its registered office at Corporate Office: 8th Floor, Western Pearl, Hitech City Rd, Hyderabad - 500 034, Telangana, India., 
                            (hereinafter referred to as <strong>"Transcell"</strong>, which terms unless repugnant to the context shall 
                            include its successors in interest and permitted assigns) of the First Part;
                        </p>

                        <p style="font-weight: 600; margin: 15px 0 10px 0;">AND</p>

                        <div style="margin-bottom: 15px;">
                            <p style="font-weight: 600; margin-bottom: 10px;">II) Client Information:</p>
                            <div style="background: white; padding: 15px; border-radius: 6px; margin-top: 10px;">
                                <p><strong>Title:</strong> ${clientParty.client_title || 'N/A'}</p>
                                <p><strong>Full Name:</strong> ${clientParty.client_full_name || 'N/A'}</p>
                                <p><strong>Relation:</strong> ${clientParty.relation_title || 'N/A'} ${clientParty.relation_name || 'N/A'}</p>
                                <p><strong>Residence:</strong> ${fullResidenceAddress}</p>
                                <p><strong>City:</strong> ${clientParty.city || 'N/A'}, ${clientParty.state || 'N/A'}</p>
                            </div>
                            <p style="font-style: italic; margin-top: 10px; font-size: 12px;">
                                (herein after referred to as the <strong>"Client"</strong>, unless repugnant to the context shall include its 
                                successor in interest and permitted assigns) of the Second Part.
                            </p>
                        </div>

                        <p style="font-weight: 600; margin-top: 20px;">
                            THIS AGREEMENT IS FOR THE FOLLOWING SERVICE TO BE PROVIDED BY TRANSCELL TO THE CLIENT:
                        </p>
                        <p style="background: #f0f9ff; padding: 15px; border-radius: 6px; border-left: 4px solid #3498db; margin-top: 10px;">
                            Processing and Storage of Umbilical Cord for the intended applications
                        </p>
                    </div>

                    <!-- Section A - Definitions -->
                    <div class="clause-section">
                        <h3 class="clause-title">A) Definitions</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 15px;">In this Agreement the following expressions are used in the context mentioned below:</p>
                            <div style="space-y: 8px; pl-4;">
                                <p style="margin-bottom: 8px;"><strong>• Baby:</strong> The newborn baby (neonate) in respect of whom the Product of Umbilical Cord and/or MSC's from Wharton's jelly as stock is stored by Transcell.</p>
                                <p style="margin-bottom: 8px;"><strong>• Client:</strong> The biological mother of the baby or father or legal guardian of the Baby, in case the mother cannot be the legal guardian, desirous of storing the Product of Umbilical Cord and/or MSC's from Wharton's Jelly with Transcell.</p>
                                <p style="margin-bottom: 8px;"><strong>• Umbilical Cord:</strong> The portion of the Umbilical Cord that remains in the placenta following the delivery of the neonate; with residing blood and tissue stem cells.</p>
                                <p style="margin-bottom: 8px;"><strong>• Enrollment Date/s:</strong> The date on which the Client executes this Agreement as well as Enrollment & Consent Form.</p>
                                <p style="margin-bottom: 8px;"><strong>• Maternal Blood:</strong> Means the blood (5ml only) collected from the biological mother of the Baby and also from the surrogate mother of the Baby(if applicable) within 48 hours before or after the birth of the baby.</p>
                                <p style="margin-bottom: 8px;"><strong>• Physician:</strong> Means the doctor/obstetrician/gynecologist, engaged by the Client, responsible for conducting the delivery as well as Umbilical Cord collection of the Baby, as indicated in the Enrollment Form.</p>
                                <p style="margin-bottom: 8px;"><strong>• Product:</strong> Means the Stem Cells obtained from the Cord.</p>
                                <p style="margin-bottom: 8px;"><strong>• Specimen/s:</strong> Means the Cord.</p>
                                <p style="margin-bottom: 8px;"><strong>• Storage Facility:</strong> Means the cryo preservation facility of Transcell, located at ALEAP Industrial Estate, Plot No: 64, Road No. 5, ALEAP Industrial Estate, Pragathi Nagar, Hyderabad - 500 090, Telangana, INDIA.</p>
                                <p style="margin-bottom: 8px;"><strong>• Collection Kit:</strong> The Kit consisting of requisite materials used for the collection of specimen/s.</p>
                                <p style="margin-bottom: 8px;"><strong>• Expanded Tissue Cells:</strong> Cultured Mesenchymal Cells.</p>
                            </div>
                        </div>
                    </div>

                    <div class="clause-section">
                        <h3 class="clause-title">B) Purpose</h3>
                        <div class="clause-content">
                            <p>Transcell Biosciences Pvt Ltd's intends to make the Clients Cord derived stem cells available primarily for future elective needs.</p>
                        </div>
                    </div>

                    <div class="clause-section">
                        <h3 class="clause-title">C) Processing and Storage of Specimen/s</h3>
                        <div class="clause-content">
                            <p>The cord and related specimen is processed under strict laboratory conditions, abiding to standards within 48 hours of delivery of the baby to ensure highest possible yield. The processed sample would be stored in liquid vapour Nitrogen. Transcell reserves the right to discard the specimen/s in case they do not match the minimum requirement with prior intimation to the client.</p>
                        </div>
                    </div>

                    <div class="clause-section">
                        <h3 class="clause-title">D) Service to be Provided by Transcell</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 15px;">Subject to the terms and conditions of this Agreement, Transcell shall immediately on receipt of the samples would conduct or cause to be conducted the following:</p>
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    <strong>Processing, cryo-preservation:</strong> The initial processing of the sample to separate, concentrate the stem cells, preparation of the stem cells for freezing and freezing in liquid vapour Nitrogen. Processing of stem cells may be either manual or automated (SEPAX). Mesenchymal stem cells isolated from cord tissue is by explant method.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    <strong>Testing:</strong> A microbiological screen on the specimen, screening of the Maternal Blood for Infectious Disease Markers (IDM) for HIV, Hepatitis B, Hepatitis C, Syphilis, Cytomegalo Virus (CMV), Human T-Cell Lymphotrophic Virus (HTLV), Malaria by in house and NAT method. Testing is performed for cell counts and sterility on the product.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    CFU, NBS, HLA & HLA cross matching will be provided as per the package opted from Annexure I.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section E - Responsibilities of the Client -->
                    <div class="clause-section">
                        <h3 class="clause-title">E) Responsibilities of the Client</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 15px;">The Client undertakes that he/she shall:</p>
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    Execute the enrollment, consent form along with the agreement form and all the required documents. The same shall be submitted to Transcell representative/s or Transcell Biosciences Pvt. Ltd., during the time of registration, prior to delivery or within 48 hours form the delivery time so as to process the specimen/s failing which Transcell would not own responsibility of processing the specimen/s and issuing the confirmation of the same.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Provide the maternal blood, umbilical cord to Transcell and give consent to processing and storage of the specimen/s, in accordance with the terms hereof.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    In case of non-availability of collection representative in interior locations, client needs to appoint the physician, make payment to the physician for conducting the delivery of the baby and collection of the specimen/s as per the requirements of Transcell.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Keep Transcell informed of client address, hospital address where delivery is to be conducted, the due date of the delivery of the baby and any changes thereof.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Should assist in the arrangement for transport of specimen/s to the facility. Transcell would own the responsibility in all the major locations which would be confirmed during the time of registration and in case Client moves to any remote place during the time of delivery then Client owns the entire responsibility of collection, transport of the specimen/s and ensures that it reaches within 48 hours from the time of delivery. The title and risk over the Maternal Blood, Umbilical Cord passes on to Transcell only on due delivery of the same to Transcell. Until such delivery, Transcell will not be liable for any loss or damage to such material supplied by the Client.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Client should inform Transcell prior to the delivery time to Transcell so that the requisite arrangements of collection can be made wherever applicable.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Comply with all the terms and conditions under this agreement, enrollment and consent form. Ensure timely payment of the prescribed fees.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Pay the cheque bounce charge (Rs. 500/- per cheque bounce) and late payment charge of Rs. 1000/- in case of default in payment.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    To carry the Transcell's Collection Kit that is provided on enrollment confirmation and consent for collection of sample or during the time of delivery.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section F - Infectious Disease Testing -->
                    <div class="clause-section">
                        <h3 class="clause-title">F) Infectious Disease Testing</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 10px;">
                                i) The Client hereby acknowledges that by executing this Agreement, the Enrollment and Consent form,
                                the Client hereby grants its consent to Transcell to perform the testing, or to have another entity
                                engaged by Transcell to perform the testing, on the Maternal Blood, and sample for stem cells.
                            </p>
                            <p>
                                ii)Notification of positive IDM testing results for HIV, Hepatitis B & C, HTLV, and Syphilis shall
                                be sent to the Client and the physicians, as per Transcell's policies, processes and procedures. If
                                the positive test results of the IDM screening mentioned above are confirmed, the Client here by
                                gives it's consent to TranscelI to provide these results to the Client and its Physician. In the
                                event of laws requiring the disclosure of the result to any authority, the Client is deemed to have
                                given consent for such an eventuality.
                            </p>
                        </div>
                    </div>

                    <!-- Section G - Fees -->
                    <div class="clause-section">
                        <h3 class="clause-title">G) Fees</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 15px;">
                                In consideration for services being rendered by Transcell in terms hereof, the Client shall pay to
                                Transcell the following fees:
                            </p>
                            <div style="background: #f8f9fa; padding: 15px; border-radius: 6px; margin: 15px 0;">
                                <p>(a) Registration Fees: Rs.10,000/-</p>
                                <p>(b) Processing Fees: As per package selected</p>
                                <p>(c) Storage Fees: As per package selected</p>
                            </div>
                            <p style="margin-top: 15px; font-size: 12px; line-height: 1.5;">
                                i) The charges are specific for the collection, transport and preservation of Stem Cells for the
                                tenure of minimum 21 years / lifetime along with all the commitments and offerings made specified in
                                agreement as per the Annexure I.
                            </p>
                            <p style="margin-top: 10px; font-size: 12px; line-height: 1.5;">
                                ii) In case of EMI where in the client provides post dated Cheques to the company, the client has to
                                ensure that sufficient funds are available on the cheque clearance date. If the cheques are bounced,
                                Refer Clause 'E(viii)' for applicable charges.
                            </p>
                            <p style="margin-top: 10px; font-size: 12px; line-height: 1.5;">
                                iii) All payments made to Transcell would be backed upon by valid receipt which would be sent along
                                with final agreement copy.
                            </p>
                        </div>
                    </div>

                    <!-- Section H - Storage Terms -->
                    <div class="clause-section">
                        <h3 class="clause-title">H) Storage Terms</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 10px;">
                                i) The Products, subject to the terms of Clause and Clause 'D' above, will be stored at the storage
                                facility located at Hyderabad. Transcell retains the right to relocate the products or a portion
                                thereof to another storage facility, Transcell will intimate the Client within 14 days of such
                                relocation in case of an unplanned shift to ensure the safety of the sample during any calamity or
                                constraints faced which are uncontrollable or beyond the reasonable control of Transcell. In case of
                                any planned shift the same would be intimated to the Client prior to the shift with specified
                                reasons for the shift and Transcell would entirely own the responsibility for the quality of the
                                sample during such shifting.
                            </p>
                            <p>
                                ii) The products will be stored in the storage facility subject to the client complying with the
                                terms and conditions of this agreement and as long as all fees payable by the client have been paid
                                in a timely manner, failing which Transcell shall have the right to deal with the products in
                                accordance with the provisions as stated in Clause 'R.(v)' hereunder.
                            </p>
                        </div>
                    </div>

                    <!-- Section I - Representation and Warranties -->
                    <div class="clause-section">
                        <h3 class="clause-title">I) Representation and Warranties</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 15px;">The Client hereby represents and warrants to Transcell that:</p>
                            <ol style="list-style: lower-roman; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    Has full power and authority to enter into this Agreement and carry out the actions contemplated
                                    hereunder;
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Is carrying the Baby or is duly authorized by the biological mother of the Baby to execute this
                                    Agreement;
                                </li>
                                <li style="margin-bottom: 8px;">All decisions taken in terms of this Agreement are completely voluntary;</li>
                                <li style="margin-bottom: 8px;">
                                    It has disclosed all relevant information including all the answers to the health questionnaire to
                                    the best of knowledge to Transcell.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section J - Assumption of Risk -->
                    <div class="clause-section">
                        <h3 class="clause-title">J) Assumption of Risk</h3>
                        <div class="clause-content">
                            <p>
                                The Client acknowledges that: It has been fully informed of, accepts and agrees to the conditions,
                                risks, limitations and costs of processing, storage and usage of the Products.
                            </p>
                        </div>
                    </div>

                    <!-- Section K - Transurance -->
                    <div class="clause-section">
                        <h3 class="clause-title">K) Transurance</h3>
                        <div class="clause-content">
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    Transcell assures that if the sample stored at its facility is not retrieved for any Client
                                    specific requirement, Scell Care will use its best efforts to find a suitable HLA match or pay up
                                    to Rs.20,00,000 (Twenty Lakh only) subject to justification of the requirement.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    In the event that the child's stem cell unit is required for any application, Scell Care supports
                                    with free of cost treatment at accredited and approved transplant centers in India/ worldwide to
                                    child and his/her immediate family.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Full payments should have been received by Transcell Biosciences as per the plan without availing any
                                    discount and any payment default.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section L - Rights to Products -->
                    <div class="clause-section">
                        <h3 class="clause-title">L) Rights to Products</h3>
                        <div class="clause-content">
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    If the Client is the only parent/legal guardian of the Baby, she/he shall be solely liable for all
                                    the obligations and entitled to all the rights hereunder. If the Client is the other parent/legal
                                    guardian of the Baby, both the parents shall be jointly and severally liable for the obligations
                                    and entitled to the rights hereunder.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    If the Client does not submit a request for renewal of services two months prior to the expiry of
                                    21 years from the date of storage of the Products, or for retrieval of the units, or relinquishes
                                    and waives all its rights and claims to the units, Transcell shall have the right, in its sole
                                    discretion, to utilize, donate for research or otherwise dispose of the Products in any manner it
                                    deems fit. The intimation about completion of tenure would be made by Transcell 6 months prior to
                                    tenure completion in the last updated address details.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section M - Retrieval of Product -->
                    <div class="clause-section">
                        <h3 class="clause-title">M) Retrieval of Product</h3>
                        <div class="clause-content">
                            <p>
                                Transcell will put in its best effort to complete the retrieval and shipping during business hours
                                within Seven (7) days of receipt of written request from the client and also a written requisition
                                from the treating physicians. The Client or the Client's designated representative shall have the
                                option of designating a shipper to pick up the stored unit at Transcell storage facility. Transcell
                                shall ship the sample to any location worldwide as confirmed during the time of retrieval by the
                                client and on receipt of the written consent of the Client for free of cost.
                            </p>
                        </div>
                    </div>

                    <!-- Section N - Disclaimer -->
                    <div class="clause-section">
                        <h3 class="clause-title">N) Disclaimer</h3>
                        <div class="clause-content">
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    Neither Transcell nor any of its Directors, Representatives, Officers, Employees, Consultants and
                                    Agents have made any representations, guarantees or warranties, express or implied, to Client of
                                    any kind other than those disclosed herein. However, any amendments issued would be valid duly
                                    signed by authorized representatives.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Transcell hereby expressly states that there is no guarantee as to the success of any intended
                                    application contemplated herein and the usability of the unit which can be determined.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Transcell expressly disclaims any liability if the samples are not collected in accordance with
                                    the terms of this Agreement. Transcell expressly disclaims any responsibility to provide any other
                                    services other than as specifically stated under this Agreement. In case of any special services
                                    to be provided the same is to be confirmed via written instrument issued as amendment to the
                                    agreement signed by authorized representatives and the Client.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section O - Limitation of Liability -->
                    <div class="clause-section">
                        <h3 class="clause-title">O) Limitation of Liability</h3>
                        <div class="clause-content">
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    <strong>Multiple Births:</strong> In the event of multiple births to the Client, if the Client
                                    desires to engage Transcell to process, cryo-preserve and store the unit for each baby, the Client
                                    shall check the appropriate box on the Enrollment Form and execute and resubmit the Enrollment and
                                    Consent Form to Transcell.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    It is hereby agreed between the Parties that Transcell's liability to the Client in respect of the
                                    aforesaid will be limited to the refund in accordance with Clause 'P'. The person/s for which the
                                    unit is stored shall at all times be deemed to be bound by the terms and conditions of this
                                    Agreement. The Client hereby indemnifies and agrees to hold harmless Transcell, its Directors,
                                    Representatives, Officers, Employees, Consultants, Agents, Shareholders, and Affiliates from any
                                    and all claims, liabilities, demands and causes of action asserted against Transcell by such
                                    person/s.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section P - Refund -->
                    <div class="clause-section">
                        <h3 class="clause-title">P) Refund</h3>
                        <div class="clause-content">
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;">
                                <li style="margin-bottom: 8px;">
                                    In the event that, this Agreement is terminated by the Client in terms hereof prior to the
                                    collection of the sample, Transcell shall refund all amounts paid by the Client other than the
                                    Registration Fees within 30 days from the intimation by the Client to Transcell.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    In the event, the sample is found to be insufficient/unfit for processing by Transcell as in
                                    Clause and Clause 'D' above, the Processing Fees and the Storage Fees paid for the applicable unit
                                    which cannot be so processed and stored, shall be refunded by Transcell. The Registration Fees
                                    shall however not be refunded to the Client.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    In either of the above stated cases the sample will be disposed of by Transcell in the manner it
                                    deems appropriate.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Subject to the above clauses, in case of premature withdrawal or retrieval before the storage plan
                                    as opted by the client, a prorate refund of the Storage Fees of the unexpired period will be made
                                    with appropriate conditions.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section Q - Force Majeure -->
                    <div class="clause-section">
                        <h3 class="clause-title">Q) Force Majeure</h3>
                        <div class="clause-content">
                            <p>
                                If either party is prevented from performing its obligation hereunder from causes which are beyond
                                its reasonable control, such as, but not limited to, acts of God or elements, bandhs, embargoes or
                                Government orders or restrictions, the other party shall be excused for nonperformance of its
                                obligation during the period such cause continues to exist, to a maximum extent of 45 days. If the
                                non-performance lasts for more than 45 days, then the party not affected by such cause shall have
                                the right to terminate this Agreement effective upon delivery of a written notice of such
                                termination to the non performing party.
                            </p>
                        </div>
                    </div>

                    <!-- Section R - Termination -->
                    <div class="clause-section">
                        <h3 class="clause-title">R) Termination</h3>
                        <div class="clause-content">
                            <p style="margin-bottom: 10px; font-weight: 600;">1. This Agreement may be terminated by:</p>
                            <ol style="list-style: lower-roman; padding-left: 20px; space-y: 8px; margin-bottom: 15px;">
                                <li>The Client in writing at any time prior to collection of the sample.</li>
                                <li>Transcell if it has exercised its rights to refuse Storage of the Specimen/s.</li>
                                <li>
                                    Transcell, if the sample is either non processable and/or non storable, including if the sample is
                                    not delivered to Transcell in accordance with Clause 'C' and Clause 'D' above.
                                </li>
                                <li>
                                    Transcell, if any payments to be made by the Client to Transcell under the Agreement has become
                                    due and payable and the Client has not paid the same within 14 days of such payment becoming so
                                    due and payable.
                                </li>
                                <li>Mutual agreement of both the parties in writing; or</li>
                                <li>Either party upon serving a prior written notice of 60 days.</li>
                            </ol>
                            <ol style="list-style: decimal; padding-left: 20px; space-y: 8px;" start={2}>
                                <li style="margin-bottom: 8px;">
                                    If this Agreement is terminated by the Client in terms of 'R.1(i)' above or by Transcell in terms
                                    of Clause 'R.1(iv)' above, the Client shall not be entitled to receive any refund of any amounts
                                    paid to Transcell.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    In the event this Agreement is terminated by Transcell in terms of Clause 'R.1(ii)', or by Client
                                    in terms of Clause 'R.1(i)' above, the refund of the fees shall be in accordance with Clause 'P'
                                    hereof.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Upon termination, the Client hereby agrees and confirms that it shall release all its rights and
                                    shall waive all its claims against Transcell and agrees Transcell shall have no liability
                                    whatsoever to the Client.
                                </li>
                                <li style="margin-bottom: 8px;">
                                    Upon termination Transcell shall be entitled to dispose of the sample (as applicable) in the
                                    manner it deems fit and proper. Notwithstanding aforesaid, and if the Client is in default in
                                    payment, Transcell shall also have the right, in its sole discretion, to utilize, donate for
                                    transplant or research or otherwise dispose of the Products in any manner it deems fit with
                                    written notice of 30 days to the Client at the last known address recorded with Transcell.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section S - Notices -->
                    <div class="clause-section">
                        <h3 class="clause-title">S) Notices</h3>
                        <div class="clause-content">
                            <ol style="list-style: lower-roman; padding-left: 20px; space-y: 8px;">
                                <li>
                                    All notices shall be in writing signed by the person giving it and may be served by hand delivery,
                                    prepaid recorded delivery or registered post addressed as follows:
                                </li>
                                <li>
                                    If to the Client: Address given in the Enrollment and Consent Form duly signed by the Client or
                                    any change of address thereafter notified to Transcell.
                                </li>
                                <li>
                                    If to Transcell, located at ALEAP Industrial Estate,Plot No: 64, Road No. 5, ALEAP Industrial Estate, Pragathi Nagar, Hyderabad - 500 090, Telangana, INDIA or such other address thereafter notified to the Client.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Section T - General -->
                    <div class="clause-section">
                        <h3 class="clause-title">T) General</h3>
                        <div class="clause-content">
                            <ol style="list-style: lower-roman; padding-left: 20px; space-y: 8px;">
                                <li>
                                    The invalidity or unenforceability of any term, phrase, clause, paragraph, or provisions hereof
                                    shall in no way affect validity or enforcement of any other provision.
                                </li>
                                <li>
                                    This Agreement sets forth the entire agreement and understanding between the parties and
                                    supercedes all prior discussions, negotiations, and agreements entered into in relation to the
                                    subject matter thereof. No party has relied on any representation of any other save for any
                                    representation expressly set out herein.
                                </li>
                                <li>
                                    Transcell reserves the rights to assign or transfer its rights and obligations hereunder to any of
                                    its related entities or to any third party having equivalent preservation standards to ensure
                                    safety of the sample for the committed tenure. The Client shall not assign its rights hereunder to
                                    any third party except as agreed under this Agreement.
                                </li>
                                <li>
                                    This Agreement may be amended only by an instrument in writing signed by duly authorized
                                    representatives of each party.
                                </li>
                                <li>
                                    Each party shall bear all its costs and expenses incurred in the negotiations, preparation,
                                    execution and implementation of this Agreement.
                                </li>
                                <li>
                                    Nothing herein shall be deemed to constitute a partnership between the parties or constitute any
                                    party the agent of the other.
                                </li>
                            </ol>
                        </div>
                    </div>

                    <!-- Signature Section for Memorandum -->
                    <div style="margin-top: 30px; background: #f8f9fa; padding: 20px; border-radius: 8px;">
                        <!-- Common heading for both signature columns -->
                        <p style="font-weight: 600; margin-bottom: 10px;">For Transcell Biosciences Private Limited</p>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 10px;">
                            <div>
                                <div style="margin-top: 15px;">
                                    <p style="font-weight: 600;">Authorized Signature</p>
                                    <!-- Card-style row: authorized signature + round seal side by side (reference: Untitled-1) -->
                                    <div style="margin-top: 10px; margin-bottom: 12px; display: flex; flex-wrap: nowrap; align-items: center; justify-content: center; gap: 24px; background: rgba(255,255,255,0.85); border-radius: 8px; padding: 10px 14px; border: 1px solid #e5e7eb;">
                                        <div style="display: flex; flex-direction: column; align-items: center;">
                                            ${signatures.authorized_person_signature ? `<img src="${signatures.authorized_person_signature}" alt="Authorized Signature" style="width: 120px; height: 120px; object-fit: contain; border-radius: 4px; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" />` : '<div style="width: 120px; height: 120px; border-radius: 4px; border: 1px solid #1a4d7a; background: #ffffff;"></div>'}
                                            <span style="margin-top: 4px; font-size: 11px; font-weight: 600; color: #6b7280; letter-spacing: 0.04em;">
                                                Authorized Signature
                                            </span>
                                        </div>
                                        ${lowerRightLogoDataUri ? `
                                            <div style="display: flex; flex-direction: column; align-items: center;">
                                                <img src="${lowerRightLogoDataUri}" alt="Company Round Seal" style="width: 110px; height: 110px; object-fit: contain; border-radius: 9999px; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" />
                                            
                                            </div>
                                        ` : ''}
                                    </div>
                                    <div style="margin-top: 6px; padding-top: 4px;">
                                        <p style="font-size: 12px; color: #4b5563;">Name: Dr.Syeda Saba Hashmiya, MD</p>
                                        <p style="font-size: 12px; color: #4b5563;">Designation: Medical Director</p>
                                        <p style="font-size: 12px; color: #4b5563;">Date: ${signatures.authorized_person_signature_date || ''}</p>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <div style="margin-top: 15px;">
                                    <p style="font-weight: 600;">Client Signature</p>
                                    <!-- Card-style row for client signature to match authorized box height -->
                                    <div style="margin-top: 10px; margin-bottom: 12px; display: flex; flex-wrap: nowrap; align-items: center; justify-content: center; gap: 24px; background: rgba(255,255,255,0.85); border-radius: 8px; padding: 10px 14px; border: 1px solid #e5e7eb;">
                                        <div style="display: flex; flex-direction: column; align-items: center;">
                                            ${signatures.client_party_signature ? `<img src="${signatures.client_party_signature}" alt="Client Signature" style="width: 120px; height: 120px; object-fit: contain; border-radius: 4px; background: #ffffff; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" />` : '<div style="width: 120px; height: 120px; border-radius: 4px; border: 1px solid #1a4d7a; background: #ffffff;"></div>'}
                                            <span style="margin-top: 4px; font-size: 11px; font-weight: 600; color: #6b7280; letter-spacing: 0.04em;">
                                                Client Signature
                                            </span>
                                        </div>
                                    </div>
                                    <div style="margin-top: 6px; padding-top: 4px;">
                                        <p style="font-size: 12px; color: #4b5563;">Name: ${signatures.client_party_name || ''}</p>
                                        <p style="font-size: 12px; color: #4b5563;">Date: ${signatures.client_party_signature_date || ''}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Informed Consent Section -->
                <div class="consent-section">
                    <h2 class="section-title">INFORMED CONSENT FORM</h2>
                    
                    <div class="prose-content">
                        <div style="background: white; padding: 25px; border-radius: 12px; margin-bottom: 25px; border-left: 4px solid #1e40af; box-shadow: 0 4px 12px rgba(30, 64, 175, 0.1);">
                            <p style="font-weight: 700; margin-bottom: 15px; font-size: 16px; color: #2c3e50;">DECLARATION OF CONSENT:</p>
                            <p style="line-height: 1.8; font-size: 13px;">
                                I, am the mother of the unborn child ("Child") representing myself, the Child, its parents, and 
                                legal guardians (collectively referred to as "the Client"). I am legally entitled to sign this 
                                document on behalf of my Child and all of its parents and guardians. I authorize Transcell Biosciences 
                                Pvt. Ltd. (Transcell), to process, and store the stem cells contained therein (collectively, "Cord") 
                                in accordance with the Client Service Agreement executed separately.
                            </p>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">1) THIS CONSENT AGREEMENT CONVEYS THAT I, FULLY UNDERSTAND THE FOLLOWING:</h3>
                        
                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>A:</strong> That the Scell Care offers storage for stem cells contained in my child's Cord.</p>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    The Cord sample will be uniquely identified and stored at a cryogenic storage facility. Transcell 
                                    will retrieve these cells at my request in accordance with the Client Service Agreement.
                                </p>
                            </div>
                        </div>

                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>B:</strong> That it is not possible to determine whether my child will develop a disease in the future which can be treated by these cells.</p>
                            </div>
                        </div>

                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>C:</strong> That a maternal blood sample is required and consent to such sample being taken.</p>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    The maternal blood sample will be tested for hepatitis, HIV (the virus that causes AIDS), 
                                    and certain other infectious diseases, utilizing blood donor screening tests kits. I consent to 
                                    the performance of tests on all the blood samples collected/received by Transcell which in the 
                                    opinion of Transcell thinks fit. Transcell will store part of this blood sample indefinitely for 
                                    the purpose of possible future tests. These tests may include but are not limited to quality 
                                    control tests, repeat infectious disease testing, genetic testing or tests not yet determined. In 
                                    the event that such tests become necessary Transcell will inform me of the required test(s) prior 
                                    to performing the test(s) and my informed consent for the testing will be obtained. I hereby 
                                    consent to Transcell's disclosure of the results of my blood test to my obstetrician, to any other 
                                    Cord storage facility to which I have authorized transfer of the stem cell units, to the 
                                    transplantation service in the event the unit is released for use, and to any government agency to 
                                    which Transcell may be required to report such results under applicable law and regulations. The 
                                    results and medical records will not be disclosed to any other person without my prior written 
                                    consent except as specifically provided herein under this Informed Consent.
                                </p>
                            </div>
                        </div>

                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>D:</strong> That if the maternal blood tests are positive for HIV, hepatitis or certain other infections, the Cord may be ineligible for storage.</p>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    Transcell will notify the Client or the Client's doctor of any positive or abnormal test results.
                                </p>
                            </div>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">2) COLLECTION OF SAMPLE</h3>

                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>A:</strong> That there is no guarantee my Child will ever need these stored units.</p>
                            </div>
                        </div>

                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>B:</strong> I understand that, under normal circumstances, collection should cause me no discomfort or pain or interfere with the birthing process.</p>
                            </div>
                        </div>

                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>C:</strong> That should the sample not be collected a processing fee will not be charged but the collection kit with contents must be returned within 25 days to Transcell for appropriate disposal, otherwise a fee of INR 10,000 will be charged.</p>
                            </div>
                        </div>

                        <div style="margin-bottom: 25px;">
                            <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 15px; border-left: 3px solid #3b82f6;">
                                <p style="font-weight: 600; margin-bottom: 12px; color: #2c3e50;"><strong>D:</strong> There is no way of knowing if the sample can be stored until it is processed at Transcell's laboratory.</p>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    If the sample is questionable or test results unavailable, an attempt will be made to contact me and determine my instructions as to the disposition of the sample. Transcell maintains the right to reject any sample due to low quantity, viral or bacterial contamination and lack of test results or late delivery/quality compromised.
                                </p>
                            </div>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">3) USE OF STORED UNIT</h3>
                        <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 25px; border-left: 3px solid #3b82f6;">
                            <p style="line-height: 1.7; font-size: 12px;">
                                I UNDERSTAND that the decision to use or not to use the stem cells stored under the Scell Care service is strictly between me and my physician.
                            </p>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">4) RIGHTS TO SAMPLE</h3>
                        <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 25px; border-left: 3px solid #3b82f6;">
                            <p style="line-height: 1.7; font-size: 12px;">
                                Subject to Transcell's rights to deal with the sample in the case of non-payment of fees, the Client shall not have control of the sample. Upon the Child to whom the sample relates reaching the age of majority, Transcell will recognize any legal claims made by the Child for the sample so long as this agreement and the Service Agreement are in effect. If the Service Agreement is terminated or expires and the Client has not requested that the sample be retrieved or destroyed, the sample shall become the property of Transcell and Transcell shall be free to do what it chooses with the sample including, but not limited to, donating the sample to a public bank or destroying it. In the event Transcell determines the sample is ineligible for storage, it will notify the Client and request instructions regarding the disposition of the sample. If the Client has not consented for the removal of the sample that is ineligible for storage from Transcell's facility within sixty (60) days of being notified of its ineligibility for storage, Transcell may dispose of sample or destroy it.
                            </p>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">5) TRANSCELL SERVICE AGREEMENT</h3>
                        <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 25px; border-left: 3px solid #3b82f6;">
                            <p style="line-height: 1.7; font-size: 12px;">
                                I agree to pay Transcell all fees required for the Scell Care service as outlined in the service agreement between Transcell and the Client (the "Service Agreement"). In the event I default on any on any payments, Transcell will mail a letter to my last address on file providing me with a 14 days period to make the payment. If I do not make the payment within the 14 days period from the date of notification, Transcell may terminate the Service Agreement and the sample will become the property of Transcell. Upon termination of the Service Agreement by Transcell, Transcell will have no further obligations to the Client.
                            </p>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">6) LIMITED LIABILITY OF TRANSCELL</h3>
                        <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin-bottom: 25px; border-left: 3px solid #3b82f6;">
                            <p style="line-height: 1.7; font-size: 12px;">
                                In consideration for Transcell agreeing to process and store the sample, I hereby for myself, the birth father and my Child and for our respective guardians and other legal representatives, heirs and estates, irrevocably and unconditionally release and discharge Transcell and its processing laboratory and their respective shareholders, directors, officers, employees, agents, representatives, and affiliates and their respective legal representatives, estates, successors and assigns, from and against any and all claims, causes of action or rights, known and unknown, that may arise from or relate to the activities and services described in this Informed Consent and the accompanying Service Agreement. Without limiting the foregoing, I further acknowledge that Transcell is not responsible in any way for the actions of others including my physician and/or nurse, the birthing hospital or medical facility, government regulations staff of the hospital or medical facility, laboratory staff, and transporters of the sample. I understand that by agreeing to this release from liability I am giving up rights that I might otherwise have now or in the future to seek money damages or other remedies or relief from Transcell, its affiliates, and other persons.
                            </p>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">7) AGREEMENT TO TERMS</h3>
                        <div style="background: white; padding: 25px; border-radius: 12px; margin-top: 20px; border: 2px solid #3b82f6; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.2);">
                            <p style="font-weight: 700; line-height: 1.8; font-size: 13px; color: #2c3e50;">
                                I UNDERSTAND that by signing this Informed Consent that I am agreeing to be legally bound by the 
                                terms of this agreement. At all times, this Informed Consent shall be read in conjunction with the 
                                Service Agreement. I Certify that I understand the risks and benefits of listed sample collection 
                                and storage, that I have read the preceding or it has been read to me, that I understand its 
                                contents and that any questions I have pertaining to this Informed Consent and the Service Agreement 
                                have been answered.
                            </p>
                        </div>

                        <div style="background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%); padding: 25px; border-radius: 12px; margin-top: 30px; border-left: 4px solid #3b82f6; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.2);">
                            <p style="font-weight: 700; margin-bottom: 15px; font-size: 16px; color: #2c3e50;">Final Certification:</p>
                            <p style="line-height: 1.7; font-size: 12px;">
                                By completing this form and providing all signatures, I certify that I have read, understood, and 
                                agree to all the terms and conditions outlined in this Client Agreement, the Scell Care Memorandum, 
                                and the Informed Consent.
                            </p>
                        </div>
                    </div>
                </div>

                <!-- Privacy Policy Section -->
                <div class="privacy-section">
                    <h2 class="section-title">PRIVACY POLICY</h2>
                    
                    <div class="prose-content">
                        <div style="background: white; padding: 25px; border-radius: 12px; margin-bottom: 25px; border: 2px solid #3b82f6; background:#f0f9ff">
                            <p style="font-weight: 700; margin-bottom: 15px; font-size: 16px; color: #2c3e50;">PRIVACY COMMITMENT:</p>
                            <p style="line-height: 1.8; font-size: 13px;">
                                Each person/client/donor/patient who agrees and enters into this agreement with Transcell
                                provided their explicit consent for us to collect, store and make available information about
                                them (including data from genetic and other assays of the samples that were collected) for
                                health-related research, and for their health to be followed over many years through medical and
                                other health-related records.
                            </p>
                        </div>

                        <h3 style="font-size: 20px; font-weight: 700; color: #2c3e50; margin: 30px 0 20px 0; text-transform: uppercase; letter-spacing: 0.5px;">Client Related</h3>

                        <div style="space-y: 20px;">
                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">Consent</h4>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    Each person/client/donor/patient who agrees and enters into this agreement with Transcell
                                    provided their explicit consent for us to collect, store and make available information about
                                    them (including data from genetic and other assays of the samples that were collected) for
                                    health-related research, and for their health to be followed over many years through medical and
                                    other health-related records.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">Why is the data collected</h4>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    Transcell collects your personal data in connection with the bio samples you have opted/elected
                                    to process for stem cell units to cryopreserve. Biobanking/Creating Repository is a long-term
                                    effort that seeks to promote health by means of facilitating studies, services that prevent
                                    diseases and identify disease mechanisms and support the development of treatments and
                                    diagnostics. Transcell collects samples and data only from persons who have granted consent to
                                    their use by Transcell in writing.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">What data is collected</h4>
                                <ul style="list-style: disc; padding-left: 25px; space-y: 8px; margin-bottom: 15px;">
                                    <li style="line-height: 1.6; font-size: 12px;">Name, personal identity related code.</li>
                                    <li style="line-height: 1.6; font-size: 12px;">Date of granting consent.</li>
                                    <li style="line-height: 1.6; font-size: 12px;">
                                        Permissions specified in the Transcell consent form/client service agreement form (permission
                                        to report possible incidental findings, permission to contact concerning possible further
                                        sample or disease history requests).
                                    </li>
                                    <li style="line-height: 1.6; font-size: 12px;">
                                        Health information you have provided to Transcell (supplementary information form filled in
                                        connection with granting Transcell consent).
                                    </li>
                                    <li style="line-height: 1.6; font-size: 12px;">Quality, number and dates of samples stored with Transcell.</li>
                                    <li style="line-height: 1.6; font-size: 12px;">Sample acquired data from machine (phenotype, molecular, proteomics sequence raw data).</li>
                                </ul>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">How is data obtained</h4>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    Transcell stores personal data that you have provided upon registration, in other words when you
                                    signed the consent form for Transcell. If you have also filled in and submitted the information
                                    form, the health information provided therein have been stored or any health checkup or test
                                    conducted. In addition, data acquired of your samples from machine collected and stored.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">For what purposes is data processed</h4>
                                <p style="line-height: 1.7; font-size: 12px; margin-bottom: 15px;">
                                    Raw data (not the analyzed report) stored with Transcell may be used, processed, transferred or
                                    disclosed for purposes of further development of applications in curing chronic diseases of
                                    specific population groups. Transcell also does research, processes further (with its own
                                    resources) on this data and stores to develop applications surrounding the use cases. If,
                                    researchers, bio-pharmaceuticals, diagnostic and analysis laboratories (domestic and
                                    international) submit an application/work order to Transcell describing the objective of the
                                    intended use of the data sets, the details are disclosed while developmental activities may be
                                    carried out in cooperation or independently.
                                </p>
                                <p style="line-height: 1.7; font-size: 12px; margin-bottom: 15px;">
                                    Any data transferred or disclosed to a 3rd party are in a coded form, in other words removed of
                                    information that may be used to identify or track the individual. Directly identifiable
                                    information is removed after combining the data and before the data are disclosed for use. Data
                                    that include personal identity codes will NOT be disclosed under any circumstances. In each
                                    disclosure, the provided material is limited to only that necessary for conducting the
                                    particular process.
                                </p>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    Before the transfer or disclosure of the material, an agreement with recipient of the disclosure
                                    on the use of the data, permitted use, restrictions on further disclosure to third parties, and
                                    obligation clause to return the data is recorded. In cases where subcontractors are used to
                                    process personal data, they are asked to employ sufficient technical and organizational measures
                                    to protect personal data and sign a data processing agreement with Transcell.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">How do we protect the data</h4>
                                <p style="line-height: 1.7; font-size: 12px; margin-bottom: 15px;">
                                    Employees of Transcell are under obligation to maintain confidentiality. Access to the filing
                                    system is restricted by user credentials and permitted only to those individuals required to do
                                    so due to their duties. Access to data in the filing system and the addition, editing and
                                    erasure of data is restricted with access rights. Transcell stores all your data securely and to
                                    the highest industry and professional standards. It undertakes regular testing of its IT systems
                                    to ensure that they are robust. Transcell also commissions external experts to test the security
                                    of systems. Printed documents that contain personal data are stored by Transcell in locked
                                    premises with controlled access and in locked containers.
                                </p>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    The data are disclosed only to permitted projects assessed by Transcell to be ethically
                                    acceptable and trustworthy. The samples and data are disclosed to projects in a coded form to
                                    ensure that all personally identifiable information on the sample and data remains undisclosed.
                                    Before Transcell provides data to any external agency, all the personal identifiers are removed,
                                    so that individual participant cannot be identified or contacted.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">How long the data is stored by us</h4>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    Your data are stored in Transcell until further notice, and the necessity of storage is assessed
                                    periodically.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">How can you review your data and rectify any inaccurate information</h4>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    The information provided by you in the consent form and the other health questionnaire is final
                                    and there will not be any instance to review and rectify at any later date.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">Erasing of data or objection to use of data</h4>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    If you have consented by signing the consent form provided by Transcell at the time of
                                    collection of the material, you can make no request further either with your data.
                                </p>
                            </div>

                            <div style="margin-bottom: 25px;">
                                <h4 style="font-size: 18px; font-weight: 600; margin-bottom: 15px; color: #2c3e50;">Data Protection Officer</h4>
                                <p style="line-height: 1.7; font-size: 12px;">
                                    We have appointed a Data Protection Officer (DPO) who can be contacted with any questions or
                                    concerns approach to data protection. Please write to the DPO at email address: 
                                    <a href="mailto:bank@tran-scell.com" style="color: #1e40af; text-decoration: underline;">bank@tran-scell.com</a>
                                </p>
                            </div>
                        </div>

                        <div style="background: #f0f9ff; padding: 25px; border-radius: 12px; margin-top: 30px; border: 2px solid #3b82f6;">
                            <p style="font-weight: 700; line-height: 1.8; font-size: 13px; color: #2c3e50;">
                                By signing this agreement, you acknowledge that you have read, understood, and agree to our 
                                Privacy Policy terms regarding the collection, use, and protection of your personal information.
                            </p>
                        </div>
                    </div>
                </div>

                <!-- Page Break -->
                <div class="page-break"></div>

                <div class="contact-details">
                    <h2 class="section-title" style="color: #2c3e50; border-color: #8b0000;">CONTACT DETAILS</h2>
                    <div style="text-align: center; margin-bottom: 25px;">
                        <p style="font-size: 16px; font-weight: 600; margin-bottom: 10px; color: #2c3e50;">Transcell Biosciences Private Limited</p>
                        <p style="font-style: italic; color: #000000;">Your Trusted Partner in Stem Cell Banking</p>
                    </div>
                    <div class="contact-grid">
                        <div class="contact-item">
                            <h4 style="color: #2c3e50;"><i style="margin-right: 8px; color: #8b0000;">🏢</i>Registered Office</h4>
                            <p style="color: #2c3e50;">8th Floor, Western Pearl, Hitech City Rd</p>
                            <p style="color: #2c3e50;">Hyderabad, Telangana 500084</p>
                            <p style="margin-top: 8px; font-size: 11px; color: #000000;">Corporate Headquarters</p>
                        </div>
                        <div class="contact-item">
                            <h4 style="color: #2c3e50;"><i style="margin-right: 8px; color: #000000;">🔬</i>Lab Address</h4>
                            <p style="color: #2c3e50;">Plot No: 64, Rd Number 5, ALEAP Industrial Estate</p>
                            <p style="color: #2c3e50;">Pragathi Nagar, Hyderabad, Telangana 500090</p>
                            <p style="margin-top: 8px; font-size: 11px; color: #000000;">Cryopreservation Facility</p>
                        </div>
                        <div class="contact-item">
                            <h4 style="color: #2c3e50;"><i style="margin-right: 8px; color: #000000;">📞</i>Contact Information</h4>
                            <p style="color: #2c3e50;"><strong style="color: #000000;">Phone:</strong> +91 40 64445559</p>
                            <p style="color: #2c3e50;"><strong style="color: #000000;">Email:</strong> bank@tran-scell.com</p>
                            <p style="margin-top: 8px; font-size: 11px; color: #000000;">Mon-Fri 9:30 AM to 5:30 PM  Sat 9:30 AM to 1:00 PM</p>
                        </div>
                        <div class="contact-item">
                            <h4 style="color: #2c3e50;"><i style="margin-right: 8px; color: #000000;">🌐</i>Web & Customer Care</h4>
                            <p style="color: #2c3e50;"><strong style="color: #000000;">Website:</strong> www.transcell.in</p>
                            <p style="color: #2c3e50;"><strong style="color: #000000;">Customer Care:</strong> +91 8985 000 888</p>
                            <p style="margin-top: 8px; font-size: 11px; color: #000000;">24/7 Emergency Support</p>
                        </div>
                    </div>
                    <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 2px solid #8b0000;">
                        <p style="font-size: 12px; margin-bottom: 5px; color: #2c3e50;">For any queries or assistance, please contact us</p>
                        <p style="font-size: 11px; color: #2c3e50">We are committed to providing exceptional service</p>
                    </div>
                </div>

                <!-- Footer -->
                <div class="footer">
                    <div style="text-align: center; margin-bottom: 20px;">
                        <div style="display: inline-block; padding: 15px 30px; background: white; border: 2px solid #8b0000; color: #2c3e50; border-radius: 8px; margin-bottom: 15px;">
                            <p style="font-size: 14px; font-weight: 600; margin-bottom: 5px; color: #2c3e50;">DOCUMENT AUTHENTICATION</p>
                            <p style="font-size: 12px; color: #2c3e50">This document was generated electronically on ${new Date().toLocaleDateString()}</p>
                            <p style="font-size: 11px; color: #2c3e50; margin-top: 5px;">Document ID: SC-${lead.agreement_date || new Date().getFullYear()}${Math.random().toString(36).substr(2, 9).toUpperCase()}</p>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-bottom: 20px; text-align: center;">
                        <div>
                            <p style="font-weight: 600; color: #2c3e50; margin-bottom: 5px;">Scell Care</p>
                            <p style="font-size: 11px; color: #2c3e50;">Stem Cell Banking Services</p>
                        </div>
                        <div>
                            <p style="font-weight: 600; color: #2c3e50; margin-bottom: 5px;">Transcell Biosciences</p>
                            <p style="font-size: 11px; color: #2c3e50">Private Limited</p>
                        </div>
                        <div>
                            <p style="font-weight: 600; color: #2c3e50; margin-bottom: 5px;">Version 1.0</p>
                            <p style="font-size: 11px; color: #2c3e50">Updated 2025</p>
                        </div>
                    </div>
                    
                    <div style="text-align: center; padding-top: 15px; border-top: 2px solid #8b0000;">
                        <p style="font-size: 11px; color: #2c3e50; margin-bottom: 5px;">© 2025 Transcell Biosciences Private Limited. All rights reserved.</p>
                        <p style="font-size: 10px; color: #2c3e50">This document is confidential and legally binding. Unauthorized reproduction is prohibited.</p>
                        <p style="font-size: 10px; color: #2c3e50; margin-top: 5px;">"Health is Happiness" - Your Trusted Partner in Stem Cell Banking</p>
                    </div>
                </div>
            </div>
        </body>
        </html>
        `;

        return { html, upperRightLogoDataUri, lowerRightLogoDataUri };
    }

    async generateCD34AccountabilityRecordPDF(record: any): Promise<Buffer> {
        if (!puppeteer) {
            return this.generateFallbackPDF(record);
        }

        let browser: any;
        try {
            browser = await puppeteer.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
            });

            const page = await browser.newPage();
            const html = this.generateCD34AccountabilityRecordHTML(record);

            await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 0 });

            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '12mm',
                    right: '12mm',
                    bottom: '12mm',
                    left: '12mm'
                }
            });
            return Buffer.from(pdfBuffer);
        } catch (err) {
            console.error('Error generating PDF with Puppeteer:', err);
            throw new Error('Failed to generate PDF');
        } finally {
            if (browser) {
                await browser.close().catch((e: any) => console.error('Error closing browser:', e));
            }
        }
    }

    async generateTCRAccountabilityRecordPDF(record: any): Promise<Buffer> {
        if (!puppeteer) {
            return this.generateFallbackPDF(record);
        }

        let browser: any;
        try {
            browser = await puppeteer.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
            });

            const page = await browser.newPage();
            const html = this.generateTCRAccountabilityRecordHTML(record);

            await page.setContent(html, { waitUntil: 'domcontentloaded', timeout: 0 });

            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '12mm',
                    right: '12mm',
                    bottom: '12mm',
                    left: '12mm'
                }
            });
            return Buffer.from(pdfBuffer);
        } catch (err) {
            console.error('Error generating PDF with Puppeteer:', err);
            throw new Error('Failed to generate PDF');
        } finally {
            if (browser) {
                await browser.close().catch((e: any) => console.error('Error closing browser:', e));
            }
        }
    }

    private generateCD34AccountabilityRecordHTML(record: any): string {
        const assetsBasePath = path.join(__dirname, '../../assets');

        const toDataUri = (filename: string) => {
            const full = path.join(assetsBasePath, filename);
            const ext = (path.extname(full) || '').toLowerCase();
            const mime = ext === '.png' ? 'image/png' : 'application/octet-stream';
            const b64 = fs.readFileSync(full).toString('base64');
            return `data:${mime};base64,${b64}`;
        };

        const upperRightLogo = toDataUri('upperRightLogo.png');
        const isoLogo = toDataUri('iso9001.png');
        const gmpSeal = toDataUri('gmp.png');
        const signatureUri = toDataUri('Authorized Signature.png');
        const papaRaoSignatureUri = toDataUri('papa_rao.png');

        const safe = (v: any) => (v === null || typeof v === 'undefined' ? '' : String(v));
        const fmtDateTime = (v: any) => {
            if (!v) return '';
            const d = new Date(v);
            if (Number.isNaN(d.getTime())) return safe(v);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            let hh = d.getHours();
            const mi = String(d.getMinutes()).padStart(2, '0');
            const ampm = hh >= 12 ? 'PM' : 'AM';
            hh = hh % 12;
            hh = hh ? hh : 12; // the hour '0' should be '12'
            const hhStr = String(hh).padStart(2, '0');
            return `${dd}-${mm}-${yyyy} ${hhStr}:${mi} ${ampm}`;
        };

        const fullName = [record.first_name, record.middle_name, record.last_name].filter(Boolean).join(' ');
        const ageSex = `${safe(record.age || '')} / ${safe(record.gender || '')}`.trim();
        const hospitalName = safe(record.hospital_details?.name || '');
        const hospitalAddress = (() => {
            const h = record.hospital_details || {};
            const a = (h.address || {});
            return [a.street_no, a.block, a.area, a.city, a.state].filter((x: any) => x && String(x).trim() !== '').join(', ');
        })();

        const par = record.product_accountability_record || {};
        const clientUniqueId = safe(record.client_unique_id || '');
        const procedureUniqueId = safe(record.procedure_unique_id || '');

        return `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      body { font-family: "Times New Roman", Times, serif; color: #000; margin: 0; }
      
      .header-fixed { position: fixed; top: 0; left: 10mm; right: 10mm; padding-top: 0; background: white; }
      .footer-fixed { position: fixed; bottom: 0; left: 10mm; right: 10mm; padding-bottom: 0; background: white; }
      
      .header-spacer { height: 32mm; border: none !important; padding: 0 !important; }
      .footer-spacer { height: 35mm; border: none !important; padding: 0 !important; }
      
      .content-table { width: 100%; border-collapse: collapse; border: none; }
      .content-table > thead > tr > td, .content-table > tbody > tr > td, .content-table > tfoot > tr > td { border: none; padding: 0; }
      
      .page { padding: 10mm; padding-top: 0; padding-bottom: 0; }
      
      .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 5px; }
      .title { text-align: center; font-weight: 700; font-size: 14px; margin: 0 0 5px; }
      .logo-right { width: 160px; }
      
      .table-wrap { border: 2px solid #000; padding: 0; }
      .data-table { width: 100%; border-collapse: collapse; }
      .data-table td { border: 1px solid #000; padding: 3px 5px; font-size: 11px; }
      .data-table td.label { width: 55%; font-weight: 700; }
      .data-table td.value { width: 45%; font-weight: normal; }
      
      .footer-top { display: flex; justify-content: space-between; align-items: flex-end; }
      .footer-left { display: flex; gap: 14px; align-items: flex-end; }
      .seal { width: 55px; height: auto; }
      .footer-signature-img { width: 80px; height: auto; display: block; margin-bottom: 2px; }
      .footer-signature-name { font-size: 10px; font-weight: 700; color: #000; }
      .footer-signature-designation { font-size: 9px; color: #000; font-style: italic; }
      .footer-line { margin-top: 5px; border-top: 2px solid #2f67b2; }
      .footer-bottom { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 5px; }
      .red-address { font-size: 9px; line-height: 1.2; color: #b04747; text-align: right; }
    </style>
  </head>
  <body>
    <div class="header-fixed">
      <div class="header">
        <div></div>
        <img class="logo-right" src="${upperRightLogo}" />
      </div>
      <div class="title">CD34 ENRICHMENT ACCOUNTABILITY REPORT</div>
    </div>
    
    <div class="footer-fixed">
      <div class="footer-top">
        <div style="text-align:left">
          <div class="footer-signature-heading" style="margin-bottom:4px; font-size:10px; font-weight:700;">Prepared by:</div>
          ${papaRaoSignatureUri ? `<img src="${papaRaoSignatureUri}" alt="Papa Rao Signature" class="footer-signature-img" style="margin-left:0; margin-right:auto;" />` : ''}
          <div class="footer-signature-name">Paparao Bolimera</div>
          <div class="footer-signature-designation">Designation: Operations Head</div>
        </div>
        <div style="text-align:right">
          <div class="footer-signature-heading" style="margin-bottom:4px; font-size:10px; font-weight:700;">Authorized Signature:</div>
          ${signatureUri ? `<img src="${signatureUri}" alt="Authorized Signature" class="footer-signature-img" style="margin-left:auto; margin-right:0;" />` : ''}
          <div class="footer-signature-name">Dr.Syeda Saba Hashmiya, MD</div>
          <div class="footer-signature-designation">Designation: Medical Director</div>
        </div>
      </div>
      <div class="footer-line"></div>
      <div class="footer-bottom">
        <div class="footer-left">
          <img class="seal" src="${gmpSeal}" />
          <img class="seal" src="${isoLogo}" />
        </div>
        <div class="red-address">
          Laboratory Address: Plot No:64, Rd Number 5, ALEAP Industrial Estate, Pragathi Nagar,<br/>
          Hyderabad, Telangana<br/>
          www.transcell.in
        </div>
      </div>
    </div>

    <div class="page">
      <table class="content-table">
        <thead>
          <tr><td><div class="header-spacer"></div></td></tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div class="table-wrap">
                <table class="data-table">
        <tr><td class="label">Patient Name</td><td class="value">${safe(fullName)}</td></tr>
        <tr><td class="label">Age / Sex</td><td class="value">${safe(ageSex)}</td></tr>
        <tr><td class="label">Patient Weight (kg)</td><td class="value"></td></tr>
        <tr><td class="label">Patient Unique ID</td><td class="value">${clientUniqueId}</td></tr>
        <tr><td class="label">Hospital Name</td><td class="value">${hospitalName}</td></tr>
        <tr><td class="label">Hospital Address</td><td class="value">${hospitalAddress}</td></tr>
        <tr><td class="label">Patient Hospital UID</td><td class="value">${procedureUniqueId}</td></tr>
        <tr><td class="label">Doctor Name</td><td class="value">${safe(record.doctor_details?.name || record.hospital_details?.doctor_name)}</td></tr>
        <tr><td class="label">Procedure Code</td><td class="value">${safe(par.product_code)}</td></tr>
        <tr><td class="label">Sample Source</td><td class="value">${safe(par.sample_source)}</td></tr>
        <tr><td class="label">Sample Collection Date &amp; Time</td><td class="value">${fmtDateTime(record.sample_collection_datetime)}</td></tr>
        <tr><td class="label">Sample Received Date &amp; Time</td><td class="value">${fmtDateTime(record.sample_received_datetime)}</td></tr>
        <tr><td class="label">Date of Procedure</td><td class="value">${safe(par.date_of_procedure)}</td></tr>
        <tr><td class="label">Product Volume (ml)</td><td class="value">${safe(par.product_volume)}</td></tr>
        <tr><td class="label">Pre Processing WBC (per µL) Count</td><td class="value">${safe(par.pre_wbc)}</td></tr>
        <tr><td class="label">Pre Processing Total CD34 (per µL) Cells</td><td class="value">${safe(par.pre_total_cd34)}</td></tr>
        <tr><td class="label">Pre Processing Viable CD34 (per µL) Cells</td><td class="value">${safe(par.pre_viable_cd34)}</td></tr>
        <tr><td class="label">Pre Processing Viable CD45+ Cells (per µL) Cells</td><td class="value">${safe(par.pre_viable_cd45)}</td></tr>
        <tr><td class="label">Pre Processing CD34+ Viability (%) 7AAD Cells</td><td class="value">${safe(par.pre_cd34_viability) ? safe(par.pre_cd34_viability) + '%' : ''}</td></tr>
        <tr><td class="label">Pre Processing Total CD3 (per µL) Cells</td><td class="value">${safe(par.pre_total_cd3)}</td></tr>
        <tr><td class="label">Pre Processing Viable CD34+ Cells / Kg<br>Body weight</td><td class="value">${safe(par.pre_viable_cd34_kg)}</td></tr>
        <tr><td class="label">Post Processing WBC (per µL) Count</td><td class="value">${safe(par.post_wbc)}</td></tr>
        <tr><td class="label">Post Processing Total CD34 (per µL) Cells</td><td class="value">${safe(par.post_total_cd34)}</td></tr>
        <tr><td class="label">Post Processing Viable CD34 (per µL) Cells</td><td class="value">${safe(par.post_viable_cd34)}</td></tr>
        <tr><td class="label">Post Processing Viable CD45+ Cells (per µL) Cells</td><td class="value">${safe(par.post_viable_cd45)}</td></tr>
        <tr><td class="label">Post Processing CD34+ Viability (%) 7AAD Cells</td><td class="value">${safe(par.post_cd34_viability) ? safe(par.post_cd34_viability) + '%' : ''}</td></tr>
        <tr><td class="label">Post Processing Total CD3 (per µL) Cells</td><td class="value">${safe(par.post_total_cd3)}</td></tr>
        <tr><td class="label">Post Processing Viable CD34+ Cells / Kg<br>Body weight</td><td class="value">${safe(par.post_viable_cd34_kg)}</td></tr>
                </table>
              </div>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr><td><div class="footer-spacer"></div></td></tr>
        </tfoot>
      </table>
    </div>
  </body>
</html>
        `;
    }

    private generateTCRAccountabilityRecordHTML(record: any): string {
        const assetsBasePath = path.join(__dirname, '../../assets');

        const toDataUri = (filename: string) => {
            const full = path.join(assetsBasePath, filename);
            const ext = (path.extname(full) || '').toLowerCase();
            const mime = ext === '.png' ? 'image/png' : 'application/octet-stream';
            const b64 = fs.readFileSync(full).toString('base64');
            return `data:${mime};base64,${b64}`;
        };

        const upperRightLogo = toDataUri('upperRightLogo.png');
        const isoLogo = toDataUri('iso9001.png');
        const gmpSeal = toDataUri('gmp.png');
        const signatureUri = toDataUri('Authorized Signature.png');
        const papaRaoSignatureUri = toDataUri('papa_rao.png');

        const safe = (v: any) => (v === null || typeof v === 'undefined' ? '' : String(v));
        const fmtDateTime = (v: any) => {
            if (!v) return '';
            const d = new Date(v);
            if (Number.isNaN(d.getTime())) return safe(v);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            let hh = d.getHours();
            const mi = String(d.getMinutes()).padStart(2, '0');
            const ampm = hh >= 12 ? 'PM' : 'AM';
            hh = hh % 12;
            hh = hh ? hh : 12; // the hour '0' should be '12'
            const hhStr = String(hh).padStart(2, '0');
            return `${dd}-${mm}-${yyyy} ${hhStr}:${mi} ${ampm}`;
        };

        const fullName = [record.first_name, record.middle_name, record.last_name].filter(Boolean).join(' ');
        const ageSex = `${safe(record.age || '')} / ${safe(record.gender || '')}`.trim();
        const hospitalName = safe(record.hospital_details?.name || '');
        const hospitalAddress = (() => {
            const h = record.hospital_details || {};
            const a = (h.address || {});
            return [a.street_no, a.block, a.area, a.city, a.state].filter((x: any) => x && String(x).trim() !== '').join(', ');
        })();

        const par = record.product_accountability_record || {};
        const clientUniqueId = safe(record.client_unique_id || '');
        const procedureUniqueId = safe(record.procedure_unique_id || '');

        return `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      body { font-family: "Times New Roman", Times, serif; color: #000; margin: 0; }
      
      .header-fixed { position: fixed; top: 0; left: 10mm; right: 10mm; padding-top: 0; background: white; }
      .footer-fixed { position: fixed; bottom: 0; left: 10mm; right: 10mm; padding-bottom: 0; background: white; }
      
      .header-spacer { height: 28mm; border: none !important; padding: 0 !important; }
      .footer-spacer { height: 35mm; border: none !important; padding: 0 !important; }
      
      .content-table { width: 100%; border-collapse: collapse; border: none; }
      .content-table > thead > tr > td, .content-table > tbody > tr > td, .content-table > tfoot > tr > td { border: none; padding: 0; }
      
      .page { padding: 10mm; padding-top: 0; padding-bottom: 0; }
      
      .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 5px; }
      .title { text-align: center; font-weight: 700; font-size: 14px; margin: 0 0 5px; }
      .logo-right { width: 160px; }
      
      .table-wrap { border: 2px solid #000; padding: 0; }
      .data-table { width: 100%; border-collapse: collapse; }
      .data-table td { border: 1px solid #000; padding: 2px 4px; font-size: 10px; }
      .data-table td.label { width: 60%; font-weight: 700; }
      .data-table td.value { width: 40%; font-weight: normal; }
      
      .footer-top { display: flex; justify-content: space-between; align-items: flex-end; }
      .footer-left { display: flex; gap: 14px; align-items: flex-end; }
      .seal { width: 55px; height: auto; }
      .footer-signature-img { width: 80px; height: auto; display: block; margin-bottom: 2px; }
      .footer-signature-name { font-size: 10px; font-weight: 700; color: #000; }
      .footer-signature-designation { font-size: 9px; color: #000; font-style: italic; }
      .footer-line { margin-top: 5px; border-top: 2px solid #2f67b2; }
      .footer-bottom { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 5px; }
      .red-address { font-size: 9px; line-height: 1.2; color: #b04747; text-align: right; }
    </style>
  </head>
  <body>
    <div class="header-fixed">
      <div class="header">
        <div></div>
        <img class="logo-right" src="${upperRightLogo}" />
      </div>
      <div class="title">TCR alpha / Beta &amp; CD45 RA Depletion<br><br>ACCOUNTABILITY REPORT</div>
    </div>
    
    <div class="footer-fixed">
      <div class="footer-top">
        <div style="text-align:left">
          <div class="footer-signature-heading" style="margin-bottom:4px; font-size:10px; font-weight:700;">Prepared by:</div>
          ${papaRaoSignatureUri ? `<img src="${papaRaoSignatureUri}" alt="Papa Rao Signature" class="footer-signature-img" style="margin-left:0; margin-right:auto;" />` : ''}
          <div class="footer-signature-name">Paparao Bolimera</div>
          <div class="footer-signature-designation">Designation: Operations Head</div>
        </div>
        <div style="text-align:right">
          <div class="footer-signature-heading" style="margin-bottom:4px; font-size:10px; font-weight:700;">Authorized Signature:</div>
          ${signatureUri ? `<img src="${signatureUri}" alt="Authorized Signature" class="footer-signature-img" style="margin-left:auto; margin-right:0;" />` : ''}
          <div class="footer-signature-name">Dr.Syeda Saba Hashmiya, MD</div>
          <div class="footer-signature-designation">Designation: Medical Director</div>
        </div>
      </div>
      <div class="footer-line"></div>
      <div class="footer-bottom">
        <div class="footer-left">
          <img class="seal" src="${gmpSeal}" />
          <img class="seal" src="${isoLogo}" />
        </div>
        <div class="red-address">
          Laboratory Address: Plot No:64, Rd Number 5, ALEAP Industrial Estate, Pragathi Nagar,<br/>
          Hyderabad, Telangana<br/>
          www.transcell.in
        </div>
      </div>
    </div>

    <div class="page">
      <table class="content-table">
        <thead>
          <tr><td><div class="header-spacer"></div></td></tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <div class="table-wrap">
                <table class="data-table">
        <tr><td class="label">Patient Name</td><td class="value">${safe(fullName)}</td></tr>
        <tr><td class="label">Age / Sex</td><td class="value">${safe(ageSex)}</td></tr>
        <tr><td class="label">Patient Weight (kg)</td><td class="value"></td></tr>
        <tr><td class="label">Patient Unique ID</td><td class="value">${clientUniqueId}</td></tr>
        <tr><td class="label">Hospital Name</td><td class="value">${hospitalName}</td></tr>
        <tr><td class="label">Hospital Address</td><td class="value">${hospitalAddress}</td></tr>
        <tr><td class="label">Patient Hospital UID</td><td class="value">${procedureUniqueId}</td></tr>
        <tr><td class="label">Doctor Name</td><td class="value">${safe(record.doctor_details?.name || record.hospital_details?.doctor_name)}</td></tr>
        <tr><td class="label">Procedure Code</td><td class="value">${safe(par.product_code)}</td></tr>
        <tr><td class="label">Sample Source</td><td class="value">${safe(par.sample_source)}</td></tr>
        <tr><td class="label">Sample Collection Date &amp; Time</td><td class="value">${fmtDateTime(record.sample_collection_datetime)}</td></tr>
        <tr><td class="label">Sample Received Date &amp; Time</td><td class="value">${fmtDateTime(record.sample_received_datetime)}</td></tr>
        <tr><td class="label">Date of Procedure</td><td class="value">${safe(par.date_of_procedure)}</td></tr>
        <tr><td class="label">Product Volume (ml) for TCR alpha / Beta DEPLETION</td><td class="value">${safe(par.product_volume_tcr)}</td></tr>
        <tr><td class="label">Product Volume (ml) for CD45RA DEPLETION</td><td class="value">${safe(par.product_volume_cd45ra)}</td></tr>
        <tr><td class="label">Pre Processing WBC (per µL) Count</td><td class="value">${safe(par.pre_wbc)}</td></tr>
        <tr><td class="label">Pre Processing Total CD34 (per µL) Cells</td><td class="value">${safe(par.pre_total_cd34)}</td></tr>
        <tr><td class="label">Pre Processing Viable CD34 (per µL) Cells</td><td class="value">${safe(par.pre_viable_cd34)}</td></tr>
        <tr><td class="label">Pre Processing Viable CD45+ Cells (per µL) Cells</td><td class="value">${safe(par.pre_viable_cd45)}</td></tr>
        <tr><td class="label">Pre Processing CD34+ Viability (%) 7AAD Cells</td><td class="value">${safe(par.pre_cd34_viability) ? safe(par.pre_cd34_viability) + '%' : ''}</td></tr>
        <tr><td class="label">Pre Processing Total CD3 (per µL) Cells</td><td class="value">${safe(par.pre_total_cd3)}</td></tr>
        <tr><td class="label">Pre Processing Viable CD34+ Cells / Kg<br>Body weight</td><td class="value">${safe(par.pre_viable_cd34_kg)}</td></tr>
        <tr><td class="label">Pre Processing TCR αβ (per µL) Cells</td><td class="value">${safe(par.pre_tcr_ab)}</td></tr>
        <tr><td class="label">Pre Processing TCRγδ (per µL) Cells</td><td class="value">${safe(par.pre_tcr_gd)}</td></tr>
        <tr><td class="label">Pre Processing CD45 RO (per µL) Cells</td><td class="value">${safe(par.pre_cd45_ro)}</td></tr>
        <tr><td class="label">Pre Processing CD45 RA (per µL) Cells</td><td class="value">${safe(par.pre_cd45_ra)}</td></tr>
        <tr><td class="label">Post Processing WBC (per µL) Count</td><td class="value">${safe(par.post_wbc)}</td></tr>
        <tr><td class="label">Post Processing Total CD34 (per µL) Cells</td><td class="value">${safe(par.post_total_cd34)}</td></tr>
        <tr><td class="label">Post Processing Viable CD34 (per µL) Cells</td><td class="value">${safe(par.post_viable_cd34)}</td></tr>
        <tr><td class="label">Post Processing Viable CD45+ Cells (per µL) Cells</td><td class="value">${safe(par.post_viable_cd45)}</td></tr>
        <tr><td class="label">Post Processing CD34+ Viability (%) 7AAD Cells</td><td class="value">${safe(par.post_cd34_viability) ? safe(par.post_cd34_viability) + '%' : ''}</td></tr>
        <tr><td class="label">Post Processing Total CD3 (per µL) Cells</td><td class="value">${safe(par.post_total_cd3)}</td></tr>
        <tr><td class="label">Post Processing Viable CD34+ Cells / Kg<br>Body weight</td><td class="value">${safe(par.post_viable_cd34_kg)}</td></tr>
        <tr><td class="label">Post Processing TCR αβ (per µL) Cells</td><td class="value">${safe(par.post_tcr_ab)}</td></tr>
        <tr><td class="label">Post Processing TCRγδ (per µL) Cells</td><td class="value">${safe(par.post_tcr_gd)}</td></tr>
        <tr><td class="label">Post Processing CD45 RO (per µL) Cells</td><td class="value">${safe(par.post_cd45_ro)}</td></tr>
        <tr><td class="label">Post Processing CD45 RA (per µL) Cells</td><td class="value">${safe(par.post_cd45_ra)}</td></tr>
                </table>
              </div>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr><td><div class="footer-spacer"></div></td></tr>
        </tfoot>
      </table>
    </div>
  </body>
</html>
        `;
    }

    private generateProductAccountabilityRecordHTML(record: any): string {
        const assetsBasePath = path.join(__dirname, '../../assets');

        const toDataUri = (filename: string) => {
            const full = path.join(assetsBasePath, filename);
            const ext = (path.extname(full) || '').toLowerCase();
            const mime = ext === '.png' ? 'image/png' : 'application/octet-stream';
            const b64 = fs.readFileSync(full).toString('base64');
            return `data:${mime};base64,${b64}`;
        };

        const upperRightLogo = toDataUri('upperRightLogo.png');
        const isoLogo = toDataUri('iso9001.png');

        const gmpSeal = toDataUri('gmp.png');
        const signatureUri = toDataUri('Authorized Signature.png');
        const papaRaoSignatureUri = toDataUri('papa_rao.png');

        const safe = (v: any) => (v === null || typeof v === 'undefined' ? '' : String(v));
        const fmtDateTime = (v: any) => {
            if (!v) return '';
            const d = new Date(v);
            if (Number.isNaN(d.getTime())) return safe(v);
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const hh = String(d.getHours()).padStart(2, '0');
            const mi = String(d.getMinutes()).padStart(2, '0');
            return `${dd}/${mm}/${yyyy} at ${hh}:${mi}`;
        };

        const fullName = [record.first_name, record.middle_name, record.last_name].filter(Boolean).join(' ');
        const ageSex = `${safe(record.age || 'N/A')} / ${safe(record.gender || 'N/A')}`.trim();
        const hospitalNameLoc = (() => {
            const h = record.hospital_details || {};
            const a = (h.address || {});
            const loc = [a.city, a.state].filter((x: any) => x && String(x).trim() !== '').join(', ');
            return [h.name, loc].filter((x: any) => x && String(x).trim() !== '').join(' - ');
        })();

        const par = record.product_accountability_record || {};

        const clientUniqueId = (() => {
            // Prefer an explicit client_unique_id if present, else derive from record.id + createdAt
            const explicit = record.client_unique_id;
            if (explicit) return safe(explicit);
            const created = record.createdAt ? new Date(record.createdAt) : new Date();
            const yyyy = created.getFullYear();
            const mm = String(created.getMonth() + 1).padStart(2, '0');
            const seq = record.id ? String(record.id).padStart(3, '0') : '001';
            return `PB-${yyyy}-${mm}-${seq}`;
        })();

        return `
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      body { font-family: "Times New Roman", Times, serif; color: #000; margin: 0; }
      /* keep space so fixed footer doesn't overlap the table */
      .page { padding: 10mm; padding-bottom: 45mm; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; }
      .title { text-align: center; font-weight: 700; font-size: 16px; margin: 4px 0 10px; }
      .logo-right { width: 180px; }
      .table-wrap { border: 2px solid #000; padding: 0; }
      table { width: 100%; border-collapse: collapse; }
      td { border: 1px solid #000; padding: 3px 6px; font-size: 12px; }
      td.label { width: 45%; font-weight: 700; }
      td.value { width: 55%; font-weight: normal; }
      .footer { position: fixed; left: 10mm; right: 10mm; bottom: 10mm; }
      .footer-top { display: flex; justify-content: space-between; align-items: flex-end; }
      .footer-left { display: flex; gap: 14px; align-items: flex-end; }
      .seal { width: 68px; height: auto; }
      .footer-signature-img { width: 100px; height: auto; display: block; margin-bottom: 2px; }
      .footer-signature-name { font-size: 11px; font-weight: 700; color: #000; }
      .footer-signature-designation { font-size: 10px; color: #000; font-style: italic; }
      .footer-line { margin-top: 10px; border-top: 2px solid #2f67b2; }
      .footer-bottom { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 8px; }
      .red-address { font-size: 10px; line-height: 1.35; color: #b04747; text-align: right; }
    </style>
  </head>
  <body>
    <div class="page">
      <div class="header">
        <div></div>
        <img class="logo-right" src="${upperRightLogo}" />
      </div>

      <div class="title">PRODUCT ACCOUNTABILITY RECORD</div>

      <div class="table-wrap">
        <table>
        <tr><td class="label">Client Unique ID</td><td class="value">${clientUniqueId || 'N/A'}</td></tr>
        <tr><td class="label">Patient Name</td><td class="value">${safe(fullName || 'N/A').toUpperCase()}</td></tr>
        <tr><td class="label">Age/Sex</td><td class="value">${safe(ageSex || 'N/A')}</td></tr>
        <tr><td class="label">Hospital Name &amp; Location</td><td class="value">${safe(hospitalNameLoc || 'N/A')}</td></tr>
        <tr><td class="label">Doctor Name</td><td class="value">${safe(record.hospital_details?.doctor_name || 'N/A')}</td></tr>
        <tr><td class="label">Product Code</td><td class="value">${safe(par.product_code || 'N/A')}</td></tr>
        <tr><td class="label">Sample Source</td><td class="value">${safe(par.sample_source || 'N/A')}</td></tr>
        <tr><td class="label">Apheresis done Date</td><td class="value">${safe(par.apheresis_done_date || 'N/A')}</td></tr>
        <tr><td class="label">Sample received Date &amp; Time</td><td class="value">${fmtDateTime(record.sample_received_datetime || 'N/A')}</td></tr>
        <tr><td class="label">Initial Sample Volume</td><td class="value">${safe(par.initial_sample_volume_ml || 'N/A')} mL</td></tr>
        <tr><td class="label">Sample Processed Date &amp; Time</td><td class="value">${fmtDateTime(record.sample_processed_datetime || 'N/A')}</td></tr>
        <tr><td class="label">Viable CD45 Count</td><td class="value">${safe(par.viable_cd45_count_cells_per_ul || 'N/A')} Cells / µL</td></tr>
        <tr><td class="label">CD34% of CD45</td><td class="value">${safe(par.cd34_percent_of_cd45 || 'N/A')} %</td></tr>
        <tr><td class="label">Total CD34 Count</td><td class="value">${safe(par.total_cd34_count_cells_per_ul || 'N/A')} Cells / µL</td></tr>
        <tr><td class="label">Viability of CD34%</td><td class="value">${safe(par.viability_cd34_percent || 'N/A')} %</td></tr>
        <tr><td class="label">Final Product Volume (Inclusive of Cryoprotectant)</td><td class="value">${safe(par.final_product_volume_ml || 'N/A')} mL</td></tr>
        <tr><td class="label">Number of Bags Stored</td><td class="value">${safe(record.total_bags || 'N/A')}</td></tr>
        <tr><td class="label">Volume / Bag</td><td class="value">${safe(par.volume_per_bag_ml || 'N/A')} mL</td></tr>
        <tr><td class="label">Cryopreservation Expiry Date</td><td class="value">${safe(par.cryopreservation_expiry_date || 'N/A')}</td></tr>
        </table>
      </div>
    </div>

    <div class="footer">
      <div class="footer-top">
        <div style="text-align:left">
          <div class="footer-signature-heading" style="margin-bottom:4px; font-size:10px; font-weight:700;">Prepared by:</div>
          ${papaRaoSignatureUri ? `<img src="${papaRaoSignatureUri}" alt="Papa Rao Signature" class="footer-signature-img" style="margin-left:0; margin-right:auto;" />` : ''}
          <div class="footer-signature-name">Paparao Bolimera</div>
          <div class="footer-signature-designation">Designation: Operations Head</div>
        </div>
        <div style="text-align:right">
          <div class="footer-signature-heading" style="margin-bottom:4px; font-size:10px; font-weight:700;">Authorized Signature:</div>
          ${signatureUri ? `<img src="${signatureUri}" alt="Authorized Signature" class="footer-signature-img" style="margin-left:auto; margin-right:0;" />` : ''}
          <div class="footer-signature-name">Dr.Syeda Saba Hashmiya, MD</div>
          <div class="footer-signature-designation">Designation: Medical Director</div>
        </div>
      </div>

      <div class="footer-line"></div>

      <div class="footer-bottom">
        <div class="footer-left">
          <img class="seal" src="${gmpSeal}" />
          <img class="seal" src="${isoLogo}" />
        </div>
        <div class="red-address">
          Laboratory Address: Plot No:64, Rd Number 5, ALEAP Industrial Estate, Pragathi Nagar,<br/>
          Hyderabad, Telangana<br/>
          www.transcell.in
        </div>
      </div>
    </div>
  </body>
</html>
        `;
    }

    private async generateFallbackPDF(lead: any): Promise<Buffer> {
        // Fallback using PDFKit if Puppeteer is not available
        const PDFDocument = require('pdfkit');

        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({
                margin: 50,
                size: 'A4'
            });

            const chunks: Buffer[] = [];

            doc.on('data', (chunk: Buffer) => chunks.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            // Header
            doc.fontSize(20).font('Helvetica-Bold').text('CLIENT AGREEMENT FORM', { align: 'center' });
            doc.fontSize(14).font('Helvetica').text('ScellCare - Stem Cell Banking', { align: 'center' });
            doc.moveDown(2);

            // Agreement Information
            doc.fontSize(16).font('Helvetica-Bold').text('Agreement Information', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica').text(`Agreement Date: ${lead.agreement_date || 'N/A'}`);
            doc.moveDown();

            // Client Party Information
            const clientParty = lead.agreement_client_party || {};
            const address = lead.address || {};
            const fullResidenceAddress = [
                address.street_no,
                address.block,
                address.area,
                address.city,
                address.state,
                address.postal_code
            ].filter(val => val && String(val).trim()).join(', ') || clientParty.residence || 'N/A';
            
            doc.fontSize(16).font('Helvetica-Bold').text('Client Party Information', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text(`Client Title: ${clientParty.client_title || 'N/A'}`);
            doc.text(`Client Full Name: ${clientParty.client_full_name || 'N/A'}`);
            doc.text(`Relation: ${clientParty.relation_title || 'N/A'} ${clientParty.relation_name || 'N/A'}`);
            doc.text(`Residence: ${fullResidenceAddress}`);
            doc.text(`City: ${clientParty.city || 'N/A'}`);
            doc.text(`State: ${clientParty.state || 'N/A'}`);
            doc.moveDown();

            // Mother's Information
            const mother = lead.agreement_mother_details || {};
            doc.fontSize(16).font('Helvetica-Bold').text('Mother\'s Information', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text(`Name: ${mother.client_name || 'N/A'} ${mother.surname || 'N/A'}`);
            doc.text(`Expected Delivery Date: ${mother.expected_delivery_date || 'N/A'}`);
            doc.text(`Occupation: ${mother.occupation || 'N/A'}`);
            doc.text(`Cell Phone: ${mother.cell_phone_1 || 'N/A'}`);
            doc.text(`Email: ${mother.email_1 || 'N/A'}`);
            doc.text(`Permanent Address: ${mother.permanent_address || 'N/A'}`);
            doc.text(`City: ${mother.city || 'N/A'}, ${mother.state || 'N/A'} ${mother.pincode || 'N/A'}`);
            doc.moveDown();

            // Father's Information
            const father = lead.agreement_father_details || {};
            doc.fontSize(16).font('Helvetica-Bold').text('Father\'s Information', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text(`Name: ${father.first_name || 'N/A'} ${father.surname || 'N/A'}`);
            doc.text(`Occupation: ${father.occupation || 'N/A'}`);
            doc.text(`Cell Phone: ${father.cell_phone || 'N/A'}`);
            doc.text(`Email: ${father.email_1 || 'N/A'}`);
            doc.moveDown();

            // Delivery Information
            const delivery = lead.agreement_delivery_details || {};
            doc.fontSize(16).font('Helvetica-Bold').text('Delivery Information', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text(`Hospital: ${delivery.hospital_name || 'N/A'}`);
            doc.text(`Location: ${delivery.hospital_location || 'N/A'}`);
            doc.text(`Contact: ${delivery.contact_no || 'N/A'}`);
            doc.text(`Doctor: ${delivery.doctor_name || 'N/A'}`);
            doc.moveDown();

            // Health Questionnaire Summary
            const health = lead.agreement_health_questionnaire || {};
            doc.fontSize(16).font('Helvetica-Bold').text('Health Questionnaire Summary', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text(`Feeling Healthy: ${health.feeling_healthy_today || 'N/A'}`);
            doc.text(`Complications: ${health.complications_this_pregnancy || 'N/A'}`);
            doc.text(`HIV Test: ${health.hiv_test || 'N/A'}`);
            doc.moveDown();

            // Signatures
            const signatures = lead.agreement_signatures || {};
            doc.fontSize(16).font('Helvetica-Bold').text('Signatures', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text(`Mother: ${signatures.mother_name || 'N/A'} - ${signatures.mother_signature_date || 'N/A'}`);
            doc.text(`Father: ${signatures.father_name || 'N/A'} - ${signatures.father_signature_date || 'N/A'}`);
            doc.moveDown(2);

            // Contact Details
            doc.fontSize(16).font('Helvetica-Bold').text('Contact Details', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text('Registered office: 8th Floor, Western Pearl, Hitech City Rd, Hyderabad, Telangana 500084');
            doc.text('Lab Address: Plot No: 64, Rd Number 5, ALEAP Industrial Estate, Pragathi Nagar, Hyderabad, Telangana 500090');
            doc.text('Phone: +91 40 64445559');
            doc.text('Email: bank@tran-scell.com');
            doc.text('Web: www.transcell.in');
            doc.moveDown(2);

            // Footer
            doc.fontSize(10).font('Helvetica').fillColor('#666666');
            doc.text(`Generated on ${new Date().toLocaleDateString()}`, { align: 'center' });
            doc.text('ScellCare - Stem Cell Banking Services', { align: 'center' });

            doc.end();
        });
    }

    private generateCombinedReportHTML(reportData: any, leadData: any): string {
        const assetsBasePath = path.join(__dirname, '../../assets');

        const toDataUri = (filename: string) => {
            try {
                const full = path.join(assetsBasePath, filename);
                if (!fs.existsSync(full)) {
                    console.warn(`Image not found: ${full}`);
                    return '';
                }
                const ext = (path.extname(full) || '').toLowerCase();
                const mime = ext === '.png' ? 'image/png' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'application/octet-stream';
                const b64 = fs.readFileSync(full).toString('base64');
                return `data:${mime};base64,${b64}`;
            } catch (err) {
                console.error(`Error loading image ${filename}:`, err);
                return '';
            }
        };

        const logoUri = toDataUri('TRANSCELL BIOSCIENCES.png');
        const isoUri = toDataUri('iso9001.png');
        const gmpUri = toDataUri('gmp.png');
        const signatureUri = toDataUri('Authorized Signature.png');
        const scellcareReportUri = toDataUri('scellcare_report.png');

        const safe = (v: any) => (v === null || typeof v === 'undefined' ? 'N/A' : String(v));
        const formatDate = (dateStr: string, format: 'slash' | 'dash' = 'slash') => {
            if (!dateStr) return 'N/A';
            try {
                const date = new Date(dateStr);
                const day = String(date.getDate()).padStart(2, '0');
                const month = String(date.getMonth() + 1).padStart(2, '0');
                const year = date.getFullYear();
                if (format === 'dash') {
                    return `${day}-${month}-${year}`;
                }
                return `${day}/${month}/${year}`;
            } catch {
                return dateStr;
            }
        };

        const formatTestResult = (value: string) => {
            if (!value) return 'N/A';
            const lower = value.toLowerCase();
            if (lower.includes('non-reactive') || lower.includes('negative')) {
                return lower.includes('non-reactive') ? 'Non-Reactive' : 'Negative';
            }
            if (lower.includes('reactive') || lower.includes('positive')) {
                const text = lower.includes('reactive') ? 'Reactive' : 'Positive';
                return `<strong>${text}</strong>`;
            }
            return value;
        };

        const formatSterilityResult = (value: string) => {
            if (!value) return 'Sterile';
            const lower = value.toLowerCase();
            if (lower.includes('non-sterile') || lower.includes('non sterile')) {
                return 'Non-Sterile';
            }
            return 'Sterile';
        };

        const tech = reportData.technical_processing || {};
        const sample = reportData.sample_collection || {};

        // Common footer HTML (used on ALL pages)
        const commonFooter = `
            <div class="common-footer">
                <div class="end-of-report-text">************<strong>End of Report</strong>*************</div>
                <div class="footer-content-wrapper">
                    <div class="signature-section">
                        ${signatureUri ? `<img src="${signatureUri}" alt="Authorized Signature" class="signature-img" />` : ''}
                        <div class="signature-name">Dr.Syeda Saba Hashmiya, MD</div>
                        <div class="signature-designation">Designation: Medical Director</div>
                        <div class="signature-label">Authorized Signature</div>
                    </div>
                    <div class="disclaimer-text">
                        Disclaimer: The information in this report is confidential and intended only for the individual or healthcare provider to whom it is addressed. Unauthorized use, disclosure, or distribution of this report is prohibited.
                    </div>
                    <div class="footer-logos-right">
                        ${gmpUri ? `<img src="${gmpUri}" alt="GMP" class="footer-cert-logo" />` : ''}
                        ${isoUri ? `<img src="${isoUri}" alt="ISO 9001" class="footer-cert-logo" />` : ''}
                    </div>
                </div>
            </div>
        `;

        return `
<!doctype html>
<html>
<head>
    <meta charset="utf-8" />
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: "Helvetica", Arial, sans-serif; color: #000; background: white; }
        
        .page { 
            page-break-after: always; 
            position: relative; 
            min-height: 100vh;
            padding: 0;
            margin: 0;
            overflow: hidden; /* Prevent content from overlapping */
        }
        
        .page:last-child { page-break-after: auto; }
        
        .page-content {
            padding: 0 20mm;
            padding-bottom: 100mm; /* Space reserved for footer - reduced to allow more content */
            min-height: calc(100vh - 100mm);
        }
        
        /* PAGE 1 STYLES */
        .scellcare-header-img {
            width: 100%;
            max-width: 100%;
            height: auto;
            display: block;
            margin: 0;
            padding: 0;
        }
        
        .title-main { 
            font-size: 28px; 
            font-weight: bold; 
            color: #1a4d7a; 
            text-align: center;
            margin: 12px 0 6px 0;
        }
        
        .title-sub { 
            font-size: 20px; 
            font-weight: bold; 
            color: #1a4d7a; 
            text-align: center;
            margin-bottom: 12px; 
        }
        
        .intro-text { 
            font-size: 11px; 
            color: #8B4513; 
            text-align: center; 
            margin-bottom: 10px;
            line-height: 1.3;
        }
        
        .records-banner {
            text-align: center;
            margin: 12px auto;
            position: relative;
            width: 100%;
            max-width: 500px;
        }
        
        .records-line {
            height: 2px;
            background-color: #D4AF37;
            width: 100%;
            position: relative;
        }
        
        .records-text {
            font-size: 14px;
            color: #1a4d7a;
            font-weight: bold;
            position: absolute;
            left: 50%;
            top: 50%;
            transform: translate(-50%, -50%);
            background: white;
            padding: 0 15px;
        }
        
        .info-table {
            width: 100%;
            max-width: 500px;
            margin: 15px auto;
            border: 2px solid #D4AF37;
            border-collapse: collapse;
        }
        
        .info-table td {
            padding: 5px 8px;
            border: 1px solid #D4AF37;
            font-size: 10px;
            line-height: 1.2;
        }
        
        .info-table td.label {
            width: 50%;
            font-weight: bold;
            background-color: #f9f9f9;
        }
        
        .info-table td.value {
            width: 50%;
        }
        
        .signature-section {
            margin-top: 40px;
            margin-left: 20px;
        }
        
        .signature-img {
            width: 120px;
            height: auto;
            margin-bottom: 5px;
        }
        
        .signature-name {
            font-size: 10px;
            color: #000;
            margin-bottom: 3px;
        }
        
        .signature-label {
            font-size: 10px;
            color: #000;
            margin-bottom: 3px;
        }
        
        .signature-title {
            font-size: 10px;
            color: #000;
        }
        
        /* PAGE 2 STYLES */
        .page2-header {
            position: absolute;
            top: 10mm;
            right: 20mm;
            z-index: 10;
            padding-top: 5px;
        }
        
        .page2-logo {
            width: 180px;
            height: auto;
        }
        
        .page3-header {
            position: absolute;
            top: 10mm;
            right: 20mm;
            z-index: 10;
            padding-top: 5px;
        }
        
        .page3-logo {
            width: 180px;
            height: auto;
        }
        
        .page2-title {
            font-size: 18px;
            font-weight: bold;
            color: #1a4d7a;
            text-align: center;
            margin-bottom: 3px;
        }
        
        .page2-subtitle {
            font-size: 16px;
            font-weight: bold;
            color: #333;
            text-align: center;
            margin-bottom: 15px;
            margin-top: 80px; /* Add space for header logo */
        }
        
        .patient-info-table {
            width: 100%;
            max-width: 500px;
            margin: 0 auto 15px;
            border: 2px solid #D4AF37;
            border-collapse: collapse;
        }
        .patient-info-table td {
            padding: 8px 12px;
            border: 1px solid #D4AF37;
            font-size: 11px;
            color: #000;
        }
        .patient-info-table td.patient-info-label {
            font-weight: bold;
            text-transform: uppercase;
            width: 40%;
        }
        .patient-info-table td.patient-info-value {
            font-weight: normal;
        }
        
        .test-table {
            width: 100%;
            max-width: 500px;
            margin: 0 auto 15px;
            border: 2px solid #D4AF37;
            border-collapse: collapse;
        }
        
        .test-table th {
            background-color: #1a4d7a;
            color: white;
            padding: 8px;
            font-size: 11px;
            font-weight: bold;
            text-align: center;
            border: 1px solid #D4AF37;
        }
        
        .test-table td {
            padding: 6px 8px;
            border: 1px solid #D4AF37;
            font-size: 10px;
            line-height: 1.2;
        }
        
        .test-table td.test-name {
            width: 65%;
        }
        
        .test-table td.test-result {
            width: 35%;
            text-align: center;
        }
        
        .section-title {
            font-size: 14px;
            font-weight: bold;
            color: #1a4d7a;
            text-align: center;
            margin: 12px 0 8px 0;
        }
        
        .end-of-report {
            text-align: center;
            font-size: 12px;
            font-weight: bold;
            color: #000;
            margin: 30px 0 20px 0;
        }
        
        .disclaimer {
            font-size: 9px;
            color: #000;
            text-align: center;
            margin-top: 20px;
            line-height: 1.4;
            padding: 0 20px;
        }
        
        /* PAGE 3 STYLES */
        .page3-title {
            font-size: 20px;
            font-weight: bold;
            color: #1a4d7a;
            text-align: center;
            margin-bottom: 15px;
            margin-top: 80px; /* Add space for header logo */
        }
        
        .page3-patient-table {
            width: 100%;
            max-width: 500px;
            margin: 0 auto 15px;
            border: 2px solid #D4AF37;
            border-collapse: collapse;
        }
        .page3-patient-table td {
            padding: 8px 12px;
            border: 1px solid #D4AF37;
            font-size: 11px;
            color: #000;
        }
        .page3-patient-table td.page3-patient-label {
            font-weight: bold;
            text-transform: uppercase;
            width: 40%;
        }
        .page3-patient-table td.page3-patient-value {
            font-weight: normal;
        }
        
        /* COMMON FOOTER STYLES (for all pages) */
        .common-footer {
            position: absolute;
            bottom: 15mm; /* Move footer up from the very bottom to allow space for border */
            left: 0;
            right: 0;
            padding: 8px 20mm;
            background: white;
            border-top: 1px solid #ddd;
            min-height: 100px;
            width: 100%;
            box-sizing: border-box;
            z-index: 1; /* Ensure footer is above other content */
        }
        
        .end-of-report-text {
            text-align: center;
            font-size: 12px;
            color: #000;
            margin-bottom: 8px;
        }
        
        .end-of-report-text strong {
            font-weight: bold;
        }
        
        .footer-content-wrapper {
            display: flex;
            flex-direction: column;
            width: 100%;
            position: relative;
            min-height: 100px;
        }
        
        .signature-section {
            margin-top: 5px;
            margin-left: 0;
            margin-bottom: 3px;
            position: relative;
        }
        
        .signature-img {
            width: 100px;
            height: auto;
            margin-bottom: -10px; /* Negative margin to overlap with name */
            position: relative;
            z-index: 2;
            display: block;
        }
        
        .signature-name {
            font-size: 10px;
            color: #000;
            font-weight: bold;
            margin-bottom: 2px;
            position: relative;
            z-index: 1;
            margin-top: 0;
            padding-top: 8px; /* Add padding to account for overlap */
        }
        
        .signature-label {
            font-size: 10px;
            color: #000;
            font-style: italic;
            margin-bottom: 1px;
        }
        
        .signature-designation {
            font-size: 10px;
            color: #000;
            font-style: italic;
            margin-bottom: 0;
        }
        
        .disclaimer-text {
            font-size: 9px;
            color: #000;
            font-style: italic;
            line-height: 1.4;
            margin-top: 3px;
            width: calc(100% - 150px);
            max-width: calc(100% - 150px);
            text-align: left;
            word-wrap: break-word;
            hyphens: auto;
            display: block;
            overflow-wrap: break-word;
            padding-right: 10px;
        }
        
        .footer-logos-right {
            display: flex;
            gap: 10px;
            align-items: center;
            flex-shrink: 0;
            position: absolute;
            bottom: 0;
            right: 0;
        }
        
        .footer-cert-logo {
            width: 60px;
            height: 60px;
        }
        
        
        @media print {
            .page { 
                page-break-after: always;
                height: 100vh;
            }
            .page:last-child { page-break-after: auto; }
            .common-footer {
                position: absolute;
                bottom: 15mm; /* Keep same offset when printing */
            }
        }
    </style>
</head>
<body>
    <!-- PAGE 1: CERTIFICATE FOR STEMCELL STORAGE -->
    <div class="page">
        ${scellcareReportUri ? `<img src="${scellcareReportUri}" alt="Scell Care Report Header" class="scellcare-header-img" />` : ''}
        <div class="page-content">
            <div class="title-main">Certificate</div>
            <div class="title-sub">FOR STEMCELL STORAGE</div>
            
            <div class="intro-text">
                This is to certify that Your Baby's Umbilical Cord<br/>
                Derived Stem cells were successfully Processed & Cryopreserved
            </div>
            
            <div class="records-banner">
                <div class="records-line"></div>
                <div class="records-text">As per our Records</div>
            </div>
            
            <table class="info-table">
                <tr><td class="label">Mother Name</td><td class="value"><strong>${safe(leadData.mother_name)}</strong></td></tr>
                <tr><td class="label">Father Name</td><td class="value"><strong>${safe(leadData.father_name)}</strong></td></tr>
                <tr><td class="label">Date of Delivery</td><td class="value">${formatDate(sample.date_of_delivery || '', 'slash')}</td></tr>
                <tr><td class="label">Client Unique ID</td><td class="value">${safe(leadData.client_unique_id)}</td></tr>
                <tr><td class="label">Sample Processed Date</td><td class="value">${formatDate(reportData.sample_processed_date || '', 'slash')}</td></tr>
                <tr><td class="label">CD34+ Cell Count / µL</td><td class="value">${safe(tech.cd34_cell_count)}</td></tr>
                <tr><td class="label">Viability of CD34+ Cells</td><td class="value">${safe(tech.cd34_viability)}%</td></tr>
                <tr><td class="label">Cryopreservation Date</td><td class="value">${formatDate(tech.cryopreservation_date || '', 'slash')}</td></tr>
                <tr><td class="label">Cryopreservation Expiry Date</td><td class="value">${safe(tech.cryopreservation_expiry || 'Life Time Of The Baby')}</td></tr>
            </table>
        </div>
        
        ${commonFooter}
    </div>
    
    <!-- PAGE 2: MATERNAL & CORD BLOOD SCREENING -->
    <div class="page">
        <div class="page-content">
            <div class="page2-header">
                ${logoUri ? `<img src="${logoUri}" alt="Transcell Biosciences" class="page2-logo" />` : ''}
            </div>
            
            <!-- <div class="page2-title">TRANSCELL BIOSCIENCES</div> -->
            <div class="page2-subtitle">Maternal & Cord Blood Screening</div>
            
            <table class="patient-info-table">
                <tr><td class="patient-info-label">MOTHER NAME</td><td class="patient-info-value"><strong>${safe(leadData.mother_name)}</strong></td></tr>
                <tr><td class="patient-info-label">UNIQUE ID</td><td class="patient-info-value">${safe(leadData.client_unique_id)}</td></tr>
                <tr><td class="patient-info-label">TEST date</td><td class="patient-info-value">${formatDate(reportData.sample_processed_date || '', 'dash')}</td></tr>
            </table>
            
            <div class="section-title">Maternal Blood Screening</div>
            <table class="test-table">
                <thead>
                    <tr>
                        <th class="test-name">TEST DESCRIPTION</th>
                        <th class="test-result">RESULT</th>
                    </tr>
                </thead>
                <tbody>
                    <tr><td class="test-name">HIV I & II</td><td class="test-result">${formatTestResult(tech.hiv_test)}</td></tr>
                    <tr><td class="test-name">HBsAg</td><td class="test-result">${formatTestResult(tech.hbsag_test)}</td></tr>
                    <tr><td class="test-name">HCV</td><td class="test-result">${formatTestResult(tech.hcv_test)}</td></tr>
                    <tr><td class="test-name">VDRL</td><td class="test-result">${formatTestResult(tech.vdrl_test)}</td></tr>
                    <tr><td class="test-name">CMV</td><td class="test-result">${formatTestResult(tech.cmv_igm_test)}</td></tr>
                    <tr><td class="test-name">HTLV</td><td class="test-result">${formatTestResult(tech.htlv_test)}</td></tr>
                    <tr><td class="test-name">Malaria Antigen</td><td class="test-result">${formatTestResult(tech.malaria_test)}</td></tr>
                </tbody>
            </table>
            
            <div class="section-title">Cord Blood Screening</div>
            <table class="test-table">
                <thead>
                    <tr>
                        <th class="test-name">TEST DESCRIPTION</th>
                        <th class="test-result">RESULT</th>
                    </tr>
                </thead>
                <tbody>
                    <tr><td class="test-name">Pre Sterility Test</td><td class="test-result">${formatSterilityResult(tech.pre_sterility_test)}</td></tr>
                    <tr><td class="test-name">Post Sterility Test</td><td class="test-result">${formatSterilityResult(tech.post_sterility_test)}</td></tr>
                    <tr><td class="test-name">Total Cell Count /UI</td><td class="test-result">${safe(tech.total_cell_count)}</td></tr>
                    <tr><td class="test-name">Absolute CD 34+ Cell Count /uL</td><td class="test-result">${safe(tech.cd34_cell_count)}</td></tr>
                    <tr><td class="test-name">CD 34+ Cell Viability</td><td class="test-result">${safe(tech.cd34_viability)}%</td></tr>
                </tbody>
            </table>
        </div>
        
        ${commonFooter}
    </div>
    
    <!-- PAGE 3: SAMPLE ACCOUNTABILITY -->
    <div class="page">
        <div class="page3-header">
            ${logoUri ? `<img src="${logoUri}" alt="Transcell Biosciences" class="page3-logo" />` : ''}
        </div>
        <div class="page-content">
            <div class="page3-title">Sample Accountability</div>
            
            <table class="page3-patient-table">
                <tr><td class="page3-patient-label">MOTHER NAME</td><td class="page3-patient-value"><strong>${safe(leadData.mother_name)}</strong></td></tr>
                <tr><td class="page3-patient-label">UNIQUE ID</td><td class="page3-patient-value">${safe(leadData.client_unique_id)}</td></tr>
            </table>
            
            <table class="info-table">
                <tr><td class="label">Delivery Hospital Name</td><td class="value"><strong>${safe(sample.hospital_name || leadData.delivery_hospital_name)}</strong></td></tr>
                <tr><td class="label">Date of Delivery</td><td class="value">${formatDate(sample.date_of_delivery || '', 'slash')}</td></tr>
                <tr><td class="label">Time of Delivery</td><td class="value">${safe(sample.time_of_delivery || leadData.time_of_delivery)}</td></tr>
                <tr><td class="label">Sample Received Date</td><td class="value">${formatDate(reportData.sample_received_date || '', 'slash')}</td></tr>
                <tr><td class="label">Sample Processed Date</td><td class="value">${formatDate(reportData.sample_processed_date || '', 'slash')}</td></tr>
                <tr><td class="label">Collected Cord Blood Volume</td><td class="value">${safe(tech.collected_volume)}ML</td></tr>
                <tr><td class="label">Final Storage Product Volume including Cryoprotectant</td><td class="value">${safe(tech.final_storage_volume)} ML</td></tr>
                <tr><td class="label">Product Storage Plan</td><td class="value">${safe(tech.storage_plan)}</td></tr>
                <tr><td class="label">Total Cell Count in Product / µL</td><td class="value">${safe(tech.total_cell_count)}</td></tr>
                <tr><td class="label">Absolute CD 34+ Cell Count in Product / µL</td><td class="value">${safe(tech.cd34_cell_count)}</td></tr>
                <tr><td class="label">CD 34+ Cell Viability in Product</td><td class="value">${safe(tech.cd34_viability)}%</td></tr>
                <tr><td class="label">Product Cryopreservation Date</td><td class="value">${formatDate(tech.cryopreservation_date || '', 'slash')}</td></tr>
                <tr><td class="label">Product Cryopreservation Tank No.</td><td class="value">${safe(tech.storage_tank_no)}</td></tr>
                <tr><td class="label">Product Cryopreservation Quadrant No.</td><td class="value">${safe(tech.storage_quadrant_no)}</td></tr>
                <tr><td class="label">Product Cryopreservation Frame No.</td><td class="value">${safe(tech.storage_frame_no)}</td></tr>
                <tr><td class="label">Product Cryopreservation Slot No.</td><td class="value">${safe(tech.storage_slot_no)}</td></tr>
                <tr><td class="label">Product Cryopreservation Ending Date</td><td class="value">${safe(tech.cryopreservation_expiry || 'Life Time Of The Baby')}</td></tr>
            </table>
        </div>
        
        ${commonFooter}
    </div>
</body>
</html>
        `;
    }
}
