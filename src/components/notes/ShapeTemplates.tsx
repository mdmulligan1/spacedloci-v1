import React from 'react';

export interface ShapeTemplate {
    id: string;
    icon: (color: string) => React.ReactNode;
    template: (color: string, width: number, height: number) => string;
}

const M = 12; // Margin to prevent clipping

export const SHAPE_TEMPLATES: ShapeTemplate[] = [
    { 
        id: 'line', 
        icon: (color: string) => <line x1="2" y1="22" x2="22" y2="2" stroke={color} strokeWidth="2" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><line x1="${M}" y1="${M}" x2="${Math.max(M, w-M)}" y2="${Math.max(M, h-M)}" stroke="${color}" stroke-width="4" stroke-linecap="round" /></svg>` 
    },
    { 
        id: 'arrow', 
        icon: (color: string) => <path d="M2 22L22 2M22 2H14M22 2V10" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />, 
        template: (color, w, h) => {
            const id = `arrowhead-main-${Math.random().toString(36).substr(2, 5)}`;
            return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><defs><marker id="${id}" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="${color}" /></marker></defs><line x1="${M}" y1="${M}" x2="${Math.max(M, w-M-2)}" y2="${Math.max(M, h-M-2)}" stroke="${color}" stroke-width="4" stroke-linecap="round" marker-end="url(#${id})" /></svg>`;
        }
    },
    { 
        id: 'double-arrow', 
        icon: (color: string) => <path d="M2 20L22 4M2 20L8 20M2 20L2 14M22 4L16 4M22 4L22 10" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />, 
        template: (color, w, h) => {
            const id = `arrowhead-double-${Math.random().toString(36).substr(2, 5)}`;
            return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><defs><marker id="${id}" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto-start-reverse"><polygon points="0 0, 10 3.5, 0 7" fill="${color}" /></marker></defs><line x1="${M+2}" y1="${M+2}" x2="${Math.max(M+2, w-M-2)}" y2="${Math.max(M+2, h-M-2)}" stroke="${color}" stroke-width="4" stroke-linecap="round" marker-end="url(#${id})" marker-start="url(#${id})" /></svg>`;
        }
    },
    { 
        id: 'right-angle', 
        icon: (color: string) => <path d="M4 4H20V20" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${M} ${M}H${Math.max(M, w-M)}V${Math.max(M, h-M)}" stroke="${color}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" /></svg>` 
    },
    { 
        id: 'curved-angle', 
        icon: (color: string) => <path d="M20 4H12C7 4 4 7 4 12V20" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${Math.max(M, w-M)} ${M}H${w/2}C${w/4+M} ${M} ${M} ${w/4+M} ${M} ${h/2}V${Math.max(M, h-M)}" stroke="${color}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" /></svg>` 
    },
    { 
        id: 'curve', 
        icon: (color: string) => <path d="M4 20C4 20 10 4 20 4" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${M} ${Math.max(M, h-M)}C${M} ${h-M} ${w/3} ${M} ${Math.max(M, w-M)} ${M}" stroke="${color}" stroke-width="4" fill="none" stroke-linecap="round" /></svg>` 
    },
    { 
        id: 'rectangle', 
        icon: (color: string) => <rect x="4" y="6" width="16" height="12" rx="1" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><rect x="${M}" y="${M}" width="${Math.max(1, w-2*M)}" height="${Math.max(1, h-2*M)}" stroke="${color}" stroke-width="4" fill="none" /></svg>` 
    },
    { 
        id: 'ellipse', 
        icon: (color: string) => <ellipse cx="12" cy="12" rx="9" ry="6" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><ellipse cx="${w/2}" cy="${h/2}" rx="${Math.max(1, (w-2*M)/2)}" ry="${Math.max(1, (h-2*M)/2)}" stroke="${color}" stroke-width="4" fill="none" /></svg>` 
    },
    { 
        id: 'parallelogram', 
        icon: (color: string) => <path d="M6 6H20L18 18H4L6 6Z" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${w*0.2+M} ${M}H${Math.max(M, w-M)}L${Math.max(M, w*0.8-M)} ${Math.max(M, h-M)}H${M}Z" stroke="${color}" stroke-width="4" fill="none" stroke-linejoin="round" /></svg>` 
    },
    { 
        id: 'triangle', 
        icon: (color: string) => <path d="M12 4L4 20H20L12 4Z" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${w/2} ${M}L${M} ${Math.max(M, h-M)}H${Math.max(M, w-M)}Z" stroke="${color}" stroke-width="4" fill="none" stroke-linejoin="round" /></svg>` 
    },
    { 
        id: 'diamond', 
        icon: (color: string) => <path d="M12 4L20 12L12 20L4 12L12 4Z" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${w/2} ${M}L${Math.max(M, w-M)} ${h/2}L${w/2} ${Math.max(M, h-M)}L${M} ${h/2}Z" stroke="${color}" stroke-width="4" fill="none" stroke-linejoin="round" /></svg>` 
    },
    { 
        id: 'coordinate-l', 
        icon: (color: string) => <path d="M6 6V18H18" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${M*2} ${M}V${Math.max(M, h-M*2)}H${Math.max(M, w-M)}" stroke="${color}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" /></svg>` 
    },
    { 
        id: 'crosshair', 
        icon: (color: string) => <path d="M12 4V20M4 12H20" stroke={color} strokeWidth="2" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${w/2} ${M}V${Math.max(M, h-M)}M${M} ${h/2}H${Math.max(M, w-M)}" stroke="${color}" stroke-width="4" fill="none" stroke-linecap="round" /></svg>` 
    },
    { 
        id: 'coordinate-full', 
        icon: (color: string) => <path d="M12 4V20M4 12H20M12 4L15 8M12 4L9 8M20 12L16 9M20 12L16 15" stroke={color} strokeWidth="1.5" fill="none" />, 
        template: (color, w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="display:block;"><path d="M${w/2} ${M}V${Math.max(M, h-M)}M${M} ${h/2}H${Math.max(M, w-M*2)}M${w/2} ${M}L${w/2+5} ${M+10}M${w/2} ${M}L${w/2-5} ${M+10}M${Math.max(M, w-M*2)} ${h/2}L${Math.max(M, w-M*2-10)} ${h/2-5}M${Math.max(M, w-M*2)} ${h/2}L${Math.max(M, w-M*2-10)} ${h/2+5}" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" /></svg>` 
    },
];
