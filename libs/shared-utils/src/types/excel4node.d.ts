declare module 'excel4node' {
    class Workbook {
        constructor(options?: WorkbookOptions);
        addWorksheet(name: string, options?: WorksheetOptions): Worksheet;
        write(filename: string, callback?: (err: Error | null, stats: any) => void): void;
        write(filename: string): Promise<any>;
    }

    class Worksheet {
        cell(row: number, col: number): Cell;
        cell(ref: string): Cell;
        column(col: number): Column;
        row(row: number): Row;
        addImage(options: ImageOptions): void;
        merge(start: CellRef, end: CellRef): void;
    }

    class Cell {
        string(val: string): Cell;
        number(val: number): Cell;
        bool(val: boolean): Cell;
        formula(val: string): Cell;
        date(val: Date): Cell;
        style(style: Style): Cell;
        link(url: string): Cell;
    }

    class Style {
        constructor(wb: Workbook);
        fill: Fill;
        font: Font;
        alignment: Alignment;
        border: Border;
        numberFormat: NumberFormat;
    }

    interface Fill {
        type(type: string): Fill;
        color(color: string): Fill;
        pattern(pattern: string): Fill;
    }

    interface Font {
        family(family: string): Font;
        size(size: number): Font;
        bold(): Font;
        italics(): Font;
        underline(): Font;
        strike(): Font;
        color(color: string): Font;
    }

    interface Alignment {
        horizontal(align: 'center' | 'left' | 'right'): Alignment;
        vertical(align: 'top' | 'center' | 'bottom'): Alignment;
        wrapText(): Alignment;
        shrinkToFit(): Alignment;
    }

    interface Border {
        left(style: BorderStyle): Border;
        right(style: BorderStyle): Border;
        top(style: BorderStyle): Border;
        bottom(style: BorderStyle): Border;
    }

    interface NumberFormat {
        format(format: string): NumberFormat;
    }

    interface Column {
        width(width: number): Column;
        freeze(): Column;
        hide(): Column;
    }

    interface Row {
        height(height: number): Row;
        freeze(): Row;
        hide(): Row;
    }

    interface WorkbookOptions {
        defaultFont?: {
            size?: number;
            name?: string;
            color?: string;
        };
        dateFormat?: string;
        workbookPassword?: string;
        worksheetPassword?: string;
    }

    interface WorksheetOptions {
        sheetFormat?: {
            baseColWidth?: number;
            defaultColWidth?: number;
            defaultRowHeight?: number;
        };
        sheetProtection?: {
            autoFilter?: boolean;
            deleteColumns?: boolean;
            deleteRows?: boolean;
            formatCells?: boolean;
            formatColumns?: boolean;
            formatRows?: boolean;
            insertColumns?: boolean;
            insertHyperlinks?: boolean;
            insertRows?: boolean;
            objects?: boolean;
            password?: string;
            pivotTables?: boolean;
            scenarios?: boolean;
            selectLockedCells?: boolean;
            selectUnlockedCells?: boolean;
            sheet?: boolean;
            sort?: boolean;
        };
        sheetView?: {
            showGridLines?: boolean;
            showRowColHeaders?: boolean;
            showZeros?: boolean;
            rightToLeft?: boolean;
            tabSelected?: boolean;
            workbookViewId?: number;
            zoomScale?: number;
            zoomScaleNormal?: number;
            zoomScalePageLayoutView?: number;
        };
    }

    interface ImageOptions {
        path?: string;
        data?: Buffer;
        name?: string;
        type?: string;
        position: {
            type: 'absolute' | 'oneCellAnchor' | 'twoCellAnchor';
            from?: CellRef;
            to?: CellRef;
        };
    }

    interface BorderStyle {
        style: string;
        color?: string;
    }

    interface CellRef {
        row: number;
        col: number;
    }

    export = Workbook;
}