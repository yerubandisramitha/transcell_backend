// Try to import puppeteer, fallback to basic PDF if not available
let puppeteer: any;
try {
    puppeteer = require('puppeteer');
} catch (err) {
    console.warn('Puppeteer not available, will use fallback PDF generation');
    puppeteer = null;
}

export class PuppeteerPDFGenerator {
    async generateClientAgreementPDF(lead: any): Promise<Buffer> {
        if (!puppeteer) {
            return this.generateFallbackPDF(lead);
        }

        try {
            const browser = await puppeteer.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox']
            });
            
            const page = await browser.newPage();
            
            // Generate HTML content that replicates the ClientAgreementForm.tsx design
            const html = this.generateAgreementHTML(lead);
            
            await page.setContent(html, { waitUntil: 'networkidle0' });
            
            // Generate PDF
            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '15mm',
                    right: '15mm',
                    bottom: '15mm',
                    left: '15mm'
                },
                displayHeaderFooter: true,
                headerTemplate: `
                    <div style="font-size: 10px; color: #666; text-align: center; width: 100%;">
                        ScellCare - Client Agreement
                    </div>
                `,
                footerTemplate: `
                    <div style="font-size: 8px; color: #666; text-align: center; width: 100%;">
                        Page <span class="pageNumber"></span> of <span class="totalPages"></span>
                    </div>
                `
            });
            
            await browser.close();
            
            // Convert Uint8Array to Buffer
            return Buffer.from(pdfBuffer);
        } catch (err) {
            console.error('Error generating PDF with Puppeteer:', err);
            throw new Error('Failed to generate PDF');
        }
    }

    private generateAgreementHTML(lead: any): string {
        const clientParty = lead.agreement_client_party || {};
        const mother = lead.agreement_mother_details || {};
        const father = lead.agreement_father_details || {};
        const delivery = lead.agreement_delivery_details || {};
        const health = lead.agreement_health_questionnaire || {};
        const signatures = lead.agreement_signatures || {};

        return `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Client Agreement - ScellCare</title>
            <style>
                @page {
                    margin: 15mm;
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
                    margin: 0 auto;
                    padding: 0;
                }
                
                .header {
                    text-align: center;
                    margin-bottom: 40px;
                    padding: 30px 20px;
                    background: linear-gradient(135deg, #2c3e50 0%, #3498db 100%);
                    color: white;
                    border-radius: 0;
                    position: relative;
                    overflow: hidden;
                }
                
                .header::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="0.5"/></pattern></defs><rect width="100" height="100" fill="url(%23grid)"/></svg>') repeat;
                    opacity: 0.3;
                }
                
                .logo {
                    width: 140px;
                    height: 70px;
                    margin: 0 auto 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    position: relative;
                    z-index: 1;
                    background: rgba(255, 255, 255, 0.1);
                    border-radius: 8px;
                    padding: 8px;
                    backdrop-filter: blur(5px);
                    border: 1px solid rgba(255, 255, 255, 0.2);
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
                    margin-bottom: 10px;
                    opacity: 0.9;
                    position: relative;
                    z-index: 1;
                }
                
                h1 {
                    font-size: 32px;
                    margin-bottom: 10px;
                    font-weight: 700;
                    letter-spacing: 1px;
                    position: relative;
                    z-index: 1;
                }
                
                .subtitle {
                    font-size: 18px;
                    opacity: 0.9;
                    font-weight: 300;
                    position: relative;
                    z-index: 1;
                }
                
                .section {
                    margin-bottom: 10px;
                    padding: 10px 12px;
                    border: 1px solid #d4d4d8;
                    border-radius: 8px;
                    background-color: #f9fafb;
                    box-shadow: 0 1px 2px rgba(0,0,0,0.05);
                }
                
                .section-title {
                    font-size: 16px;
                    font-weight: 600;
                    color: #2c3e50;
                    margin-bottom: 6px;
                    padding-bottom: 4px;
                    border-bottom: 2px solid #3498db;
                    letter-spacing: 0.3px;
                }
                
                .form-grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 8px;
                    margin-bottom: 8px;
                }
                
                .form-group {
                    margin-bottom: 8px;
                }
                
                .form-group.full-width {
                    grid-column: 1 / -1;
                }
                
                label {
                    display: block;
                    font-weight: 600;
                    margin-bottom: 4px;
                    color: #374151;
                    font-size: 12px;
                    letter-spacing: 0.2px;
                }
                
                .value {
                    padding: 6px 10px;
                    background: white;
                    border: 1px solid #d1d5db;
                    border-radius: 4px;
                    min-height: 20px;
                    font-size: 12px;
                    box-shadow: inset 0 1px 1px rgba(0,0,0,0.03);
                }
                
                .memorandum-section {
                    background: white;
                    border: 2px solid #3498db;
                    border-radius: 8px;
                    padding: 20px;
                    margin: 20px 0;
                    box-shadow: 0 2px 6px rgba(52, 152, 219, 0.15);
                }
                
                .memorandum-header {
                    text-align: center;
                    margin-bottom: 15px;
                }
                
                .memorandum-title {
                    font-size: 20px;
                    font-weight: 700;
                    color: #2c3e50;
                    margin-bottom: 8px;
                    letter-spacing: 0.8px;
                }
                
                .agreement-parties {
                    background: #f8f9fa;
                    padding: 15px;
                    border-radius: 6px;
                    margin: 15px 0;
                    border-left: 3px solid #3498db;
                }
                
                .clause-section {
                    margin: 15px 0;
                    padding: 12px 0;
                    border-bottom: 1px solid #e5e7eb;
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
                    color: #374151;
                    font-size: 11px;
                }
                
                .signature-section {
                    margin-top: 20px;
                    padding: 20px;
                    background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
                    border-radius: 8px;
                    border: 2px solid #3498db;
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
                    border-bottom: 2px solid #2c3e50;
                    height: 40px;
                    margin: 10px 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-style: italic;
                    color: #6b7280;
                    font-size: 12px;
                }
                
                .contact-details {
                    background: linear-gradient(135deg, #2c3e50 0%, #3498db 100%);
                    color: white;
                    padding: 25px;
                    border-radius: 8px;
                    margin-top: 20px;
                    box-shadow: 0 4px 12px rgba(44, 62, 80, 0.3);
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
                }
                
                .contact-item p {
                    margin-bottom: 5px;
                    font-size: 11px;
                    line-height: 1.4;
                }
                
                .health-questionnaire {
                    background: #e0f2fe;
                    border: 1px solid #1e40af;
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
                
                .footer {
                    text-align: center;
                    margin-top: 25px;
                    padding: 15px;
                    border-top: 2px solid #d4d4d8;
                    color: #6b7280;
                    font-size: 10px;
                    background: #f8f9fa;
                }
                
                .consent-section {
                    background: #fff7ed;
                    border: 1px solid #fed7aa;
                    border-radius: 6px;
                    padding: 15px;
                    margin: 15px 0;
                }
                
                .privacy-section {
                    background: #f0f9ff;
                    border: 1px solid #bae6fd;
                    border-radius: 6px;
                    padding: 15px;
                    margin: 15px 0;
                }
                
                .prose-content {
                    text-align: justify;
                    line-height: 1.5;
                    color: #374151;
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
                }
            </style>
        </head>
        <body>
            <div class="container">
                <!-- Header -->
                <div class="header">
                    <div class="logo">
                        <img src="data:image/jpeg;base64,/9j/4QAYRXhpZgAASUkqAAgAAAAAAAAAAAAAAP/sABFEdWNreQABAAQAAAA8AAD/4QMcaHR0cDovL25zLmFkb2JlLmNvbS94YXAvMS4wLwA8P3hwYWNrZXQgYmVnaW49Iu+7vyIgaWQ9Ilc1TTBNcENlaGlIenJlU3pOVGN6a2M5ZCI/PiA8eDp4bXBtZXRhIHhtbG5zOng9ImFkb2JlOm5zOm1ldGEvIiB4OnhtcHRrPSJBZG9iZSBYTVAgQ29yZSA3LjEtYzAwMCA3OS5iMGY4YmU5MCwgMjAyMS8xMi8xNS0yMToyNToxNSAgICAgICAgIj4gPHJkZjpSREYgeG1sbnM6cmRmPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5LzAyLzIyLXJkZi1zeW50YXgtbnMjIj4gPHJkZjpEZXNjcmlwdGlvbiByZGY6YWJvdXQ9IiIgeG1sbnM6eG1wTU09Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC9tbS8iIHhtbG5zOnN0UmVmPSJodHRwOi8vbnMuYWRvYmUuY29tL3hhcC8xLjAvc1R5cGUvUmVzb3VyY2VSZWYjIiB4bWxuczp4bXA9Imh0dHA6Ly9ucy5hZG9iZS5jb20veGFwLzEuMC8iIHhtcE1NOkRvY3VtZW50SUQ9InhtcC5kaWQ6MTA5OEVCNjc0ODBFMTFGMEFCRTFGRkRFN0RBMDM4NDIiIHhtcE1NOkluc3RhbmNlSUQ9InhtcC5paWQ6MTA5OEVCNjY0ODBFMTFGMEFCRTFGRkRFN0RBMDM4NDIiIHhtcDpDcmVhdG9yVG9vbD0iQWRvYmUgUGhvdG9zaG9wIDIwMjIgV2luZG93cyI+IDx4bXBNTTpEZXJpdmVkRnJvbSBzdFJlZjppbnN0YW5jZUlEPSIyQUZDN0RCMkFCNjU1MzQyMDI3MzU3OUM3RDYxNUQ3OCIgc3RSZWY6ZG9jdW1lbnRJRD0iMkFGQzdEQjJBQjY1NTM0MjAyNzM1NzlDN0Q2MTVENzgiLz4gPC9yZGY6RGVzY3JpcHRpb24+IDwvcmRmOlJERj4gPC94OnhtcG1ldGE+IDw/eHBhY2tldCBlbmQ9InIiPz7/7gAOQWRvYmUAZMAAAAAB/9sAhAAGBAQEBQQGBQUGCQYFBgkLCAYGCAsMCgoLCgoMEAwMDAwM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" alt="ScellCare Logo" />
                    </div>
                    <div class="company-tagline">TRANSCELL BIOSCIENCES</div>
                    <h1>Client Agreement Form</h1>
                    <div class="subtitle">Stem Cell Banking Services - Comprehensive Agreement</div>
                    <div class="company-tagline" style="margin-top: 15px;">"Health is Happiness" - Your Trusted Partner</div>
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
                            <div class="value">${clientParty.residence || 'N/A'}</div>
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
                                                street_no: 'Street No.',
                                                block: 'Block',
                                                area: 'Area',
                                                city: 'City',
                                                state: 'State',
                                                pincode: 'Postal Code'
                                            };
                                            return `${labels[key] || key}: ${value}`;
                                        })
                                        .join(', ') : 
                                    mother.permanent_address || 'N/A'
                                }
                            </div>
                        </div>
                        <div class="form-group full-width">
                            <label>House Address</label>
                            <div class="value" style="font-size: 11px; line-height: 1.4;">
                                ${mother.house_address && typeof mother.house_address === 'object' ? 
                                    Object.entries(mother.house_address as Record<string, string>)
                                        .filter(([key, value]) => value && value.trim())
                                        .map(([key, value]) => {
                                            const labels: Record<string, string> = {
                                                street_no: 'Street No.',
                                                block: 'Block',
                                                area: 'Area',
                                                city: 'City',
                                                state: 'State',
                                                pincode: 'Postal Code'
                                            };
                                            return `${labels[key] || key}: ${value}`;
                                        })
                                        .join(', ') : 
                                    mother.house_address || 'N/A'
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
                                ${signatures.mother_signature ? '[Signature Available]' : 'Signature'}
                            </div>
                            <p><strong>Name:</strong> ${signatures.mother_name || 'N/A'}</p>
                            <p><strong>Date:</strong> ${signatures.mother_signature_date || 'N/A'}</p>
                        </div>
                        <div class="signature-box">
                            <h3>Father's Signature</h3>
                            <div class="signature-line">
                                ${signatures.father_signature ? '[Signature Available]' : 'Signature'}
                            </div>
                            <p><strong>Name:</strong> ${signatures.father_name || 'N/A'}</p>
                            <p><strong>Date:</strong> ${signatures.father_signature_date || 'N/A'}</p>
                        </div>
                    </div>
                </div>

                <!-- ScellCare Memorandum Section -->
                <div class="memorandum-section">
                    <div class="memorandum-header">
                        <h2 class="memorandum-title">SCELLCARE - MEMORANDUM OF AGREEMENT</h2>
                        <p style="text-align: center; font-style: italic; color: #6b7280; margin-bottom: 20px;">
                            Comprehensive Stem Cell Banking Services Agreement
                        </p>
                    </div>

                    <div class="agreement-parties">
                        <p style="font-weight: 600; margin-bottom: 15px; font-size: 16px;">THIS AGREEMENT is entered into on: <strong>${lead.agreement_date || 'N/A'}</strong></p>
                        
                        <p style="font-weight: 600; margin-bottom: 10px;">BY AND BETWEEN:</p>
                        
                        <p style="margin-bottom: 15px; line-height: 1.6;">
                            <strong>I)</strong> Transcell Biosciences Private Limited, a company incorporated under the Companies Act, 1956, 
                            having its registered office at Corporate Office: Plot No. 70-A/B, Door No.8-293/82/2, 
                            Sri Venkateshwara Road, Road No.12, Banjara Hills, MLA Colony, Hyderabad - 500 034, Telangana, India., 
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
                                <p><strong>Residence:</strong> ${clientParty.residence || 'N/A'}</p>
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

                    <!-- Key Clauses Summary -->
                    <div class="clause-section">
                        <h3 class="clause-title">A) Definitions</h3>
                        <div class="clause-content">
                            <p>In this Agreement the following expressions are used in the context mentioned below:</p>
                            <ul style="margin: 15px 0; padding-left: 20px;">
                                <li><strong>Baby:</strong> The newborn baby (neonate) in respect of whom the Product of Umbilical Cord and/or MSC's from Wharton's jelly as stock is stored by Transcell.</li>
                                <li><strong>Client:</strong> The biological mother of the baby or father or legal guardian of the Baby, desirous of storing the Product of Umbilical Cord and/or MSC's from Wharton's Jelly with Transcell.</li>
                                <li><strong>Umbilical Cord:</strong> The portion of the Umbilical Cord that remains in the placenta following the delivery of the neonate; with residing blood and tissue stem cells.</li>
                                <li><strong>Storage Facility:</strong> Means the cryo preservation facility of Transcell, located at ALEAP Industrial Estate, Plot No: 64, Road No. 5, Gajularamaram Hyderabad - 500 090, Telangana, INDIA.</li>
                            </ul>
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
                            <p>Subject to the terms and conditions of this Agreement, Transcell shall immediately on receipt of the samples would conduct or cause to be conducted the following:</p>
                            <ol style="margin: 15px 0; padding-left: 20px;">
                                <li><strong>Processing, cryo-preservation:</strong> The initial processing of the sample to separate, concentrate the stem cells, preparation of the stem cells for freezing and freezing in liquid vapour Nitrogen.</li>
                                <li><strong>Testing:</strong> A microbiological screen on the specimen, screening of the Maternal Blood for Infectious Disease Markers (IDM) for HIV, Hepatitis B, Hepatitis C, Syphilis, and others.</li>
                            </ol>
                        </div>
                    </div>

                    <div class="clause-section">
                        <h3 class="clause-title">E) Responsibilities of the Client</h3>
                        <div class="clause-content">
                            <p>The Client undertakes that he/she shall:</p>
                            <ol style="margin: 15px 0; padding-left: 20px;">
                                <li>Execute the enrollment, consent form along with the agreement form and all the required documents.</li>
                                <li>Provide the maternal blood, umbilical cord to Transcell and give consent to processing and storage of the specimen/s.</li>
                                <li>Keep Transcell informed of client address, hospital address where delivery is to be conducted, the due date of the delivery.</li>
                                <li>Comply with all the terms and conditions under this agreement and ensure timely payment of the prescribed fees.</li>
                            </ol>
                        </div>
                    </div>

                    <div class="clause-section">
                        <h3 class="clause-title">F) Fees</h3>
                        <div class="clause-content">
                            <p>In consideration for services being rendered by Transcell in terms hereof, the Client shall pay to Transcell the following fees:</p>
                            <div style="background: #f8f9fa; padding: 15px; border-radius: 6px; margin: 15px 0;">
                                <p><strong>(a) Registration Fees:</strong> Rs.10,000/-</p>
                                <p><strong>(b) Processing Fees:</strong> As per package selected</p>
                                <p><strong>(c) Storage Fees:</strong> As per package selected</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="page-break"></div>

                <!-- Informed Consent Section -->
                <div class="consent-section">
                    <h2 class="section-title" style="color: #92400e; border-color: #92400e;">INFORMED CONSENT FORM</h2>
                    
                    <div class="prose-content">
                        <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #f59e0b;">
                            <p style="font-weight: 600; margin-bottom: 10px;">DECLARATION OF CONSENT:</p>
                            <p style="line-height: 1.7;">
                                I, am the mother of the unborn child ("Child") representing myself, the Child, its parents, and 
                                legal guardians (collectively referred to as "the Client"). I am legally entitled to sign this 
                                document on behalf of my Child and all of its parents and guardians. I authorize Transcell Biosciences 
                                Pvt. Ltd. (Transcell), to process, and store the stem cells contained therein (collectively, "Cord") 
                                in accordance with the Client Service Agreement executed separately.
                            </p>
                        </div>

                        <h3 style="font-size: 18px; font-weight: 600; color: #92400e; margin: 25px 0 15px 0;">1) UNDERSTANDING AND ACKNOWLEDGEMENT</h3>
                        
                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>A:</strong> Storage Services Understanding</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                That the Scellcare offers storage for stem cells contained in my child's Cord. 
                                The Cord sample will be uniquely identified and stored at a cryogenic storage facility. Transcell 
                                will retrieve these cells at my request in accordance with the Client Service Agreement.
                            </p>
                        </div>

                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>B:</strong> Future Disease Uncertainty</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                That it is not possible to determine whether my child will develop a disease 
                                in the future which can be treated by these cells.
                            </p>
                        </div>

                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>C:</strong> Maternal Blood Testing Consent</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                That a maternal blood sample is required and consent to such sample being 
                                taken. The maternal blood sample will be tested for hepatitis, HIV (the virus that causes AIDS), 
                                and certain other infectious diseases. I consent to the performance of tests on all the blood samples 
                                collected by Transcell. I hereby consent to Transcell's disclosure of the results to my obstetrician, 
                                to any other Cord storage facility, to the transplantation service, and to any government agency 
                                as required by law.
                            </p>
                        </div>

                        <h3 style="font-size: 18px; font-weight: 600; color: #92400e; margin: 25px 0 15px 0;">2) COLLECTION OF SAMPLE</h3>
                        
                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>A:</strong> No Guarantee of Usage</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                That there is no guarantee my Child will ever need these stored units.
                            </p>
                        </div>

                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>B:</strong> Collection Process</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                I understand that, under normal circumstances, collection should cause me no 
                                discomfort or pain or interfere with the birthing process.
                            </p>
                        </div>

                        <h3 style="font-size: 18px; font-weight: 600; color: #92400e; margin: 25px 0 15px 0;">3) AGREEMENT TO TERMS</h3>
                        <div style="background: #fef3c7; padding: 15px; border-radius: 6px; border-left: 4px solid #f59e0b; margin-top: 10px;">
                            <p style="font-weight: 600; line-height: 1.7;">
                                I UNDERSTAND that by signing this Informed Consent that I am agreeing to be legally bound by the 
                                terms of this agreement. I Certify that I understand the risks and benefits of listed sample collection 
                                and storage, that I have read the preceding or it has been read to me, that I understand its 
                                contents and that any questions I have pertaining to this Informed Consent and the Service Agreement 
                                have been answered.
                            </p>
                        </div>
                    </div>
                </div>

                <div class="page-break"></div>

                <!-- Privacy Policy Section -->
                <div class="privacy-section">
                    <h2 class="section-title" style="color: #1e40af; border-color: #1e40af;">PRIVACY POLICY</h2>
                    
                    <div class="prose-content">
                        <div style="background: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; border-left: 4px solid #3b82f6;">
                            <p style="font-weight: 600; margin-bottom: 10px;">PRIVACY COMMITMENT:</p>
                            <p style="line-height: 1.7;">
                                At ScellCare, we are committed to protecting your personal information and maintaining your privacy. 
                                This Privacy Policy outlines how we collect, use, store, and protect your information in accordance with 
                                applicable laws and regulations.
                            </p>
                        </div>

                        <h3 style="font-size: 18px; font-weight: 600; color: #1e40af; margin: 25px 0 15px 0;">1) INFORMATION WE COLLECT</h3>
                        
                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>A:</strong> Personal Information</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                We collect personal information including names, addresses, contact details, medical information, 
                                and health questionnaire responses necessary for providing stem cell banking services.
                            </p>
                        </div>

                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>B:</strong> Medical Information</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                We collect health-related information including maternal blood test results, medical history, 
                                and other health data necessary for sample processing and storage eligibility.
                            </p>
                        </div>

                        <h3 style="font-size: 18px; font-weight: 600; color: #1e40af; margin: 25px 0 15px 0;">2) HOW WE USE YOUR INFORMATION</h3>
                        
                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>A:</strong> Service Provision</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                To provide stem cell processing, storage, and related services as outlined in your agreement.
                            </p>
                        </div>

                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>B:</strong> Communication</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                To communicate with you regarding your account, services, and important updates.
                            </p>
                        </div>

                        <h3 style="font-size: 18px; font-weight: 600; color: #1e40af; margin: 25px 0 15px 0;">3) DATA PROTECTION</h3>
                        
                        <div style="margin-bottom: 20px;">
                            <p style="font-weight: 600; margin-bottom: 10px;"><strong>A:</strong> Security Measures</p>
                            <p style="margin-left: 20px; line-height: 1.6;">
                                We implement appropriate technical and organizational measures to protect your information 
                                against unauthorized access, alteration, disclosure, or destruction.
                            </p>
                        </div>

                        <div style="background: #dbeafe; padding: 15px; border-radius: 6px; border-left: 4px solid #3b82f6; margin-top: 20px;">
                            <p style="font-weight: 600; line-height: 1.7;">
                                By signing this agreement, you acknowledge that you have read, understood, and agree to our 
                                Privacy Policy terms regarding the collection, use, and protection of your personal information.
                            </p>
                        </div>
                    </div>
                </div>

                <div class="page-break"></div>

                <div class="contact-details">
                    <h2 class="section-title" style="color: white; border-color: white;">CONTACT DETAILS</h2>
                    <div style="text-align: center; margin-bottom: 25px;">
                        <p style="font-size: 16px; font-weight: 600; margin-bottom: 10px;">Transcell Biosciences Private Limited</p>
                        <p style="font-style: italic; opacity: 0.9;">Your Trusted Partner in Stem Cell Banking</p>
                    </div>
                    <div class="contact-grid">
                        <div class="contact-item">
                            <h4><i style="margin-right: 8px;">🏢</i>Registered Office</h4>
                            <p>8th Floor, Western Pearl, Hitech City Rd</p>
                            <p>Hyderabad, Telangana 500084</p>
                            <p style="margin-top: 8px; font-size: 11px; opacity: 0.8;">Corporate Headquarters</p>
                        </div>
                        <div class="contact-item">
                            <h4><i style="margin-right: 8px;">🔬</i>Lab Address</h4>
                            <p>Plot No: 64, Rd Number 5, ALEAP Industrial Estate</p>
                            <p>Pragathi Nagar, Hyderabad, Telangana 500090</p>
                            <p style="margin-top: 8px; font-size: 11px; opacity: 0.8;">Cryopreservation Facility</p>
                        </div>
                        <div class="contact-item">
                            <h4><i style="margin-right: 8px;">📞</i>Contact Information</h4>
                            <p><strong>Phone:</strong> +91 40 64445559</p>
                            <p><strong>Email:</strong> bank@tran-scell.com</p>
                            <p style="margin-top: 8px; font-size: 11px; opacity: 0.8;">Business Hours: 9:00 AM - 6:00 PM</p>
                        </div>
                        <div class="contact-item">
                            <h4><i style="margin-right: 8px;">🌐</i>Web & Customer Care</h4>
                            <p><strong>Website:</strong> www.transcell.in</p>
                            <p><strong>Customer Care:</strong> +91 8985 000 888</p>
                            <p style="margin-top: 8px; font-size: 11px; opacity: 0.8;">24/7 Emergency Support</p>
                        </div>
                    </div>
                    <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.3);">
                        <p style="font-size: 12px; margin-bottom: 5px;">For any queries or assistance, please contact us</p>
                        <p style="font-size: 11px; opacity: 0.8;">We are committed to providing exceptional service</p>
                    </div>
                </div>

                <!-- Footer -->
                <div class="footer">
                    <div style="text-align: center; margin-bottom: 20px;">
                        <div style="display: inline-block; padding: 15px 30px; background: linear-gradient(135deg, #2c3e50 0%, #3498db 100%); color: white; border-radius: 8px; margin-bottom: 15px;">
                            <p style="font-size: 14px; font-weight: 600; margin-bottom: 5px;">DOCUMENT AUTHENTICATION</p>
                            <p style="font-size: 12px; opacity: 0.9;">This document was generated electronically on ${new Date().toLocaleDateString()}</p>
                            <p style="font-size: 11px; opacity: 0.8; margin-top: 5px;">Document ID: SC-${lead.agreement_date || new Date().getFullYear()}${Math.random().toString(36).substr(2, 9).toUpperCase()}</p>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-bottom: 20px; text-align: center;">
                        <div>
                            <p style="font-weight: 600; color: #2c3e50; margin-bottom: 5px;">ScellCare</p>
                            <p style="font-size: 11px; color: #6b7280;">Stem Cell Banking Services</p>
                        </div>
                        <div>
                            <p style="font-weight: 600; color: #2c3e50; margin-bottom: 5px;">Transcell Biosciences</p>
                            <p style="font-size: 11px; color: #6b7280;">Private Limited</p>
                        </div>
                        <div>
                            <p style="font-weight: 600; color: #2c3e50; margin-bottom: 5px;">Version 1.0</p>
                            <p style="font-size: 11px; color: #6b7280;">Updated 2025</p>
                        </div>
                    </div>
                    
                    <div style="text-align: center; padding-top: 15px; border-top: 1px solid #d4d4d8;">
                        <p style="font-size: 11px; color: #6b7280; margin-bottom: 5px;">© 2025 Transcell Biosciences Private Limited. All rights reserved.</p>
                        <p style="font-size: 10px; color: #9ca3af;">This document is confidential and legally binding. Unauthorized reproduction is prohibited.</p>
                        <p style="font-size: 10px; color: #9ca3af; margin-top: 5px;">"Health is Happiness" - Your Trusted Partner in Stem Cell Banking</p>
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
            doc.fontSize(16).font('Helvetica-Bold').text('Client Party Information', { align: 'center' });
            doc.moveDown();
            doc.fontSize(12).font('Helvetica');
            doc.text(`Client Title: ${clientParty.client_title || 'N/A'}`);
            doc.text(`Client Full Name: ${clientParty.client_full_name || 'N/A'}`);
            doc.text(`Relation: ${clientParty.relation_title || 'N/A'} ${clientParty.relation_name || 'N/A'}`);
            doc.text(`Residence: ${clientParty.residence || 'N/A'}`);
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
}
