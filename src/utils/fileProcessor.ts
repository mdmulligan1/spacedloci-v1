import { pdfjs } from 'react-pdf';
import ePub from 'epubjs';
import mammoth from 'mammoth';

// Set worker for pdfjs - Using the worker provided by react-pdf/pdfjs-dist
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export interface ProcessedFile {
    type: 'printout' | 'attachment';
    pages: string[]; // Data URLs of images
    fileName: string;
}

export const processFileForNotes = async (file: File): Promise<ProcessedFile> => {
    const extension = file.name.split('.').pop()?.toLowerCase();
    
    if (extension === 'pdf') {
        try {
            const pages = await processPDF(file);
            return { type: 'printout', pages, fileName: file.name };
        } catch (error) {
            console.error('Error processing PDF:', error);
            return { type: 'attachment', pages: [], fileName: file.name };
        }
    } else if (extension === 'epub') {
        try {
            const pages = await processEPUB(file);
            return { type: 'printout', pages, fileName: file.name };
        } catch (error) {
            console.error('Error processing EPUB:', error);
            return { type: 'attachment', pages: [], fileName: file.name };
        }
    } else if (extension === 'docx') {
        try {
            const pages = await processDOCX(file);
            return { type: 'printout', pages, fileName: file.name };
        } catch (error) {
            console.error('Error processing DOCX:', error);
            return { type: 'attachment', pages: [], fileName: file.name };
        }
    }

    return { type: 'attachment', pages: [], fileName: file.name };
};

const processPDF = async (file: File): Promise<string[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    const pages: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2.0 }); // High quality
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        if (!context) continue;
        
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
            canvasContext: context,
            viewport: viewport
        } as any).promise;

        pages.push(canvas.toDataURL('image/png'));
    }

    return pages;
};

const processEPUB = async (file: File): Promise<string[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const book = ePub(arrayBuffer);
    const pages: string[] = [];
    
    const container = document.createElement('div');
    container.style.width = '800px';
    container.style.position = 'fixed';
    container.style.left = '-10000px';
    document.body.appendChild(container);

    try {
        const rendition = book.renderTo(container, {
            width: 800,
            height: 1000
        });

        await rendition.display();
        
        for (let i = 0; i < 5; i++) {
            await new Promise(resolve => setTimeout(resolve, 500));
            
            if (i === 0) {
                const coverUrl = await book.coverUrl();
                if (coverUrl) pages.push(coverUrl);
            }
            // Note: capturing actual content as image would require html2canvas
            
            try {
                await rendition.next();
            } catch (e) {
                break;
            }
        }
    } finally {
        document.body.removeChild(container);
    }
    
    return pages;
};

const processDOCX = async (file: File): Promise<string[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer });
    const html = result.value;
    
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100">
            <foreignObject width="100%" height="100%">
                <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: sans-serif; padding: 40px; background: white;">
                    ${html}
                </div>
            </foreignObject>
        </svg>
    `;
    
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    
    return [url]; 
};
