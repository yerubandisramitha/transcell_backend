import * as Excel from 'exceljs';
import * as https from 'https';

import { Readable } from 'stream';

class ExcelHelper {
    async readExcelFile(url: string): Promise<any[][][]> {
        return new Promise((resolve, reject) => {
            https.get(url, (resp: any) => {
                const chunks: Buffer[] = [];
                resp.on('data', (data: Buffer) => {
                    chunks.push(data);
                }).on('end', async () => {
                    try {
                        const workbook = new Excel.Workbook();
                        const stream = Readable.from(chunks);
    
                        // Read the stream and extract data
                        await workbook.xlsx.read(stream);
                        console.log("XLSX Read Completed...(excel to json ready)");
    
                        const excel_to_json: any[][][] = []; // 3D array to hold data from all sheets
    
                        // Iterate through all worksheets
                        workbook.eachSheet((worksheet: any, sheetId: number) => {
                            const sheetData: any[][] = [];
    
                            // Get the actual row and column count for empty cell handling
                            const columnCount = worksheet.columnCount;
                            console.log("columnCount ",columnCount );
                            
    
                            // Iterate through rows and cells for each sheet
                            worksheet.eachRow({ includeEmpty: false }, (row: any, rowNumber: any) => {
                                const rowData: any[] = [];
    
                                // Iterate over all columns to capture empty and null values
                                for (let colNumber = 1; colNumber <= columnCount; colNumber++) {
                                    const cell = row.getCell(colNumber);
                                    rowData.push(cell.value !== undefined ? cell.value : null); // Use `null` for undefined/empty cells
                                }
    
                                sheetData.push(rowData);
                            });
    
                            excel_to_json.push(sheetData); // Add sheet data to the main array
                        });
    
                        resolve(excel_to_json); // Resolve with data from all worksheets
                    } catch (error) {
                        reject(error);
                    }
                });
            }).on('error', (error: any) => {
                reject(error);
            });
        });
    }  
}

export {ExcelHelper} ;
