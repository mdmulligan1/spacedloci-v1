import React, { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';
import { useAppStore } from '../../store/store';
import { getImageByTitle } from '../../services/wikiMediaService';
import { mediaCache } from '../../utils/mediaCache';

const SemanticCanvas: React.FC = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const appRef = useRef<PIXI.Application | null>(null);
    const [isPixiReady, setIsPixiReady] = useState(false);
    
    // @ts-ignore
    const cards = useAppStore(s => s.cards || []); 
    
    const cameraContainerRef = useRef<PIXI.Container | null>(null);
    const cardContainersRef = useRef<Map<string, PIXI.Container>>(new Map());
    const lastTargetRef = useRef<[number, number] | null>(null);
    const manualModeRef = useRef(false);

    useEffect(() => {
        if (!containerRef.current) return;
        
        let isSetup = true;
        const app = new PIXI.Application();

        const initPixi = async () => {
            await app.init({
                resizeTo: containerRef.current || undefined,
                backgroundColor: 0x0a0a0c,
                antialias: true,
                resolution: window.devicePixelRatio || 1,
            });
            
            if (!isSetup || !containerRef.current) {
                app.destroy(true);
                return;
            }

            containerRef.current.appendChild(app.canvas);
            appRef.current = app;

            const cameraRoot = new PIXI.Container();
            // Start at center
            cameraRoot.x = app.screen.width / 2;
            cameraRoot.y = app.screen.height / 2;
            app.stage.addChild(cameraRoot);
            cameraContainerRef.current = cameraRoot;

            // Background hippocampus image
            PIXI.Assets.load('/assets/hippocampus.webp').then((texture) => {
                if (!isSetup) return;
                const bg = new PIXI.Sprite(texture);
                bg.alpha = 0.1;
                bg.anchor.set(0.5);
                cameraRoot.addChildAt(bg, 0); 
            }).catch(() => {});

            // Interactivity
            app.stage.eventMode = 'static';
            app.stage.hitArea = app.screen;

            let isDragging = false;
            let lastPos = { x: 0, y: 0 };

            app.stage.on('pointerdown', (e) => {
                isDragging = true;
                lastPos = { x: e.global.x, y: e.global.y };
                manualModeRef.current = true;
            });

            app.stage.on('pointermove', (e) => {
                if (isDragging && cameraContainerRef.current) {
                    const dx = e.global.x - lastPos.x;
                    const dy = e.global.y - lastPos.y;
                    cameraContainerRef.current.x += dx;
                    cameraContainerRef.current.y += dy;
                    lastPos = { x: e.global.x, y: e.global.y };
                }
            });

            app.stage.on('pointerup', () => isDragging = false);
            app.stage.on('pointerupoutside', () => isDragging = false);

            containerRef.current?.addEventListener('wheel', (e: WheelEvent) => {
                if (!cameraContainerRef.current) return;
                e.preventDefault();

                const rect = containerRef.current?.getBoundingClientRect();
                if (!rect) return;
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;

                const camera = cameraContainerRef.current;
                const localX = (mouseX - camera.x) / camera.scale.x;
                const localY = (mouseY - camera.y) / camera.scale.y;

                const scaleAmount = -e.deltaY * 0.001;
                const newScale = Math.max(0.1, Math.min(5, camera.scale.x + scaleAmount));
                
                camera.scale.set(newScale);
                camera.x = mouseX - localX * camera.scale.x;
                camera.y = mouseY - localY * camera.scale.y;

                manualModeRef.current = true;
            }, { passive: false });

            const ticker = () => {
                if (cameraContainerRef.current) {
                    // @ts-ignore
                    const target = useAppStore.getState().cameraSync?.semanticTarget;
                    
                    // If target changed, re-enable auto-pan
                    if (target && (target[0] !== lastTargetRef.current?.[0] || target[1] !== lastTargetRef.current?.[1])) {
                        manualModeRef.current = false;
                        lastTargetRef.current = target;
                    }

                    if (!manualModeRef.current && target && target.length === 2) {
                        const cx = app.screen.width / 2;
                        const cy = app.screen.height / 2;
                        
                        // @ts-ignore
                        const targetScale = useAppStore.getState().cameraSync?.scale || 1;
                        cameraContainerRef.current.scale.x += (targetScale - cameraContainerRef.current.scale.x) * 0.05;
                        cameraContainerRef.current.scale.y += (targetScale - cameraContainerRef.current.scale.y) * 0.05;

                        const targetX = cx - target[0] * cameraContainerRef.current.scale.x;
                        const targetY = cy - target[1] * cameraContainerRef.current.scale.y;
                        cameraContainerRef.current.x += (targetX - cameraContainerRef.current.x) * 0.05;
                        cameraContainerRef.current.y += (targetY - cameraContainerRef.current.y) * 0.05;
                    }

                    // Hierarchical repulsion to preserve clusters and proportionality
                    const cardMap = new Map((cards as any[]).map(c => [c.id, c]));
                    const cardEntries = Array.from(cardContainersRef.current.entries());
                    
                    for (let i = 0; i < cardEntries.length; i++) {
                        for (let j = i + 1; j < cardEntries.length; j++) {
                            const [id1, c1] = cardEntries[i];
                            const [id2, c2] = cardEntries[j];
                            
                            const card1 = cardMap.get(id1);
                            const card2 = cardMap.get(id2);
                            if (!card1 || !card2) continue;

                            const isSameCluster = card1.cluster_label === card2.cluster_label;
                            const minDistance = isSameCluster ? 90 : 250;
                            const force = isSameCluster ? 0.05 : 0.02; // Softer force for inter-cluster

                            const dx = c2.x - c1.x;
                            const dy = c2.y - c1.y;
                            const distSq = dx * dx + dy * dy;
                            const minDistSq = minDistance * minDistance;
                            
                            if (distSq < minDistSq) {
                                const dist = Math.sqrt(distSq) || 0.1;
                                const overlap = minDistance - dist;
                                
                                const pushX = (dx / dist) * overlap * force;
                                const pushY = (dy / dist) * overlap * force;
                                
                                const nudgeX = dist < 1 ? (Math.random() - 0.5) * 5 : 0;
                                const nudgeY = dist < 1 ? (Math.random() - 0.5) * 5 : 0;

                                c1.x -= pushX + nudgeX;
                                c1.y -= pushY + nudgeY;
                                c2.x += pushX + nudgeX;
                                c2.y += pushY + nudgeY;
                            }
                        }
                    }
                }
            };
            app.ticker.add(ticker);
            setIsPixiReady(true);
        };

        initPixi();

        return () => {
            isSetup = false;
            if (appRef.current) {
                appRef.current.destroy(true, { children: true });
            }
        };
    }, []);

    // Render cards
    useEffect(() => {
        if (!isPixiReady || !cameraContainerRef.current) return;
        
        const container = cameraContainerRef.current;
        const currentCards = new Set(cards.map((c: any) => c.id));
        
        // Remove old cards
        cardContainersRef.current.forEach((cont, id) => {
            if (!currentCards.has(id)) {
                container.removeChild(cont);
                cont.destroy({ children: true });
                cardContainersRef.current.delete(id);
            }
        });

        // Add or update cards
        cards.forEach((card: any) => {
            let cardCont = cardContainersRef.current.get(card.id);
            
            if (!cardCont) {
                cardCont = new PIXI.Container();
                cardCont.x = card.semantic_x || 0;
                cardCont.y = card.semantic_y || 0;
                
                // Background
                const bg = new PIXI.Graphics();
                bg.roundRect(-40, -30, 80, 60, 8);
                bg.fill({ color: 0xffffff, alpha: 0.9 });
                bg.stroke({ color: 0xeab308, width: 2 });
                bg.label = 'bg';
                cardCont.addChild(bg);

                // Image Placeholder
                const imgPlaceholder = new PIXI.Graphics();
                imgPlaceholder.rect(-30, -25, 60, 30);
                imgPlaceholder.fill({ color: 0xf3f4f6, alpha: 1 });
                imgPlaceholder.label = 'placeholder';
                cardCont.addChild(imgPlaceholder);

                // Text
                const text = new PIXI.Text({
                    text: card.front,
                    style: {
                        fontSize: 8,
                        fill: 0x000000,
                        wordWrap: true,
                        wordWrapWidth: 70,
                        align: 'center',
                    }
                });
                text.anchor.set(0.5);
                text.y = 15;
                text.label = 'front_text';
                cardCont.addChild(text);

                container.addChild(cardCont);
                cardContainersRef.current.set(card.id, cardCont);
            } else {
                // Update existing card position and text
                cardCont.x = card.semantic_x || 0;
                cardCont.y = card.semantic_y || 0;
                const textObj = cardCont.children.find(c => c.label === 'front_text') as PIXI.Text;
                if (textObj) textObj.text = card.front;
            }

            // Unified image loading logic
            const currentImgSource = card.front_image_url || card.wikiPageTitle || '';
            // @ts-ignore - custom property for tracking
            if (cardCont._lastLoadedSrc !== currentImgSource) {
                // @ts-ignore
                cardCont._lastLoadedSrc = currentImgSource;

                const load = async () => {
                    let blobUrl: string | null = null;

                    // Step 1: Resolve a local/blob URL to bypass CORS in PIXI
                    if (card.front_image_url) {
                        const src = card.front_image_url;
                        if (src.startsWith('blob:') || src.startsWith('data:')) {
                            blobUrl = src;
                        } else if (src.startsWith('http')) {
                            blobUrl = await mediaCache.fetchAndCache(src);
                        }
                    }

                    if (!blobUrl && card.wikiPageTitle) {
                        blobUrl = await getImageByTitle(card.wikiPageTitle);
                    }

                    const placeholder = cardCont?.children.find((c: any) => c.label === 'placeholder');

                    if (blobUrl) {
                        try {
                            const texture = await new Promise<PIXI.Texture>((resolve, reject) => {
                                const img = new Image();
                                img.onload = () => {
                                    resolve(PIXI.Texture.from(img));
                                };
                                img.onerror = (e) => {
                                    reject(e);
                                };
                                img.src = blobUrl!;
                            });

                            if (!cardCont) return;

                            let sprite = cardCont.children.find((c: any) => c instanceof PIXI.Sprite && c.label === 'img_sprite') as PIXI.Sprite;
                            if (!sprite) {
                                sprite = new PIXI.Sprite(texture);
                                sprite.label = 'img_sprite';
                                sprite.anchor.set(0.5);
                                sprite.y = -10;
                                cardCont.addChild(sprite);
                            } else {
                                sprite.texture = texture;
                            }

                            const tw = texture.width || 1;
                            const th = texture.height || 1;
                            const scale = Math.min(60 / tw, 30 / th);
                            sprite.scale.set(scale);

                            if (placeholder) (placeholder as any).alpha = 0;
                        } catch (err) {
                            console.warn('[SemanticCanvas] Failed to create texture:', blobUrl, err);
                            if (placeholder) (placeholder as any).alpha = 0.3;
                        }
                    } else {
                        if (placeholder) (placeholder as any).alpha = 0.3;
                    }
                };
                load();
            }
        });
    }, [cards, isPixiReady]);

    return <div ref={containerRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />;
};

export default SemanticCanvas;
