import React, { useEffect, useRef, useCallback, useState } from 'react';
import * as Cesium from 'cesium';
import "cesium/Build/Cesium/Widgets/widgets.css";
import { useAppStore } from '../../store/store';
import type { KnowledgeNode, ReviewState } from '../../types/types';
import { fetchWikipediaImage } from '../../utils/wikipedia';
import { getCustomImage, getCustomLocationImage } from '../../services/storage/CustomImageStorage';

const NODE_WIDTH_PX = 320;
const NODE_HEIGHT_PX = 240;

const CesiumCanvas: React.FC = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const viewerRef = useRef<Cesium.Viewer | null>(null);
    const entityMapRef = useRef<Map<string, Cesium.Entity>>(new Map());
    const prevReviewStateRef = useRef<ReviewState | null>(null);
    const sequenceIdRef = useRef<number>(0);

    const nodes = useAppStore((s) => s.nodes);
    const reviewState = useAppStore((s) => s.reviewState);
    const revealAnswer = useAppStore((s) => s.revealAnswer);
    const cameraMode = useAppStore((s) => s.cameraMode);
    const isPickingLocation = useAppStore((s) => s.isPickingLocation);
    const setPickingLocation = useAppStore((s) => s.setPickingLocation);

    // Refs for performance
    const polylineCollectionRef = useRef<Cesium.PolylineCollection | null>(null);

    // Initialize Cesium Viewer
    useEffect(() => {
        if (!containerRef.current) return;

        // Ensure we don't request Ion token
        Cesium.Ion.defaultAccessToken = '';

        const viewer = new Cesium.Viewer(containerRef.current, {
            requestRenderMode: true,
            maximumRenderTimeChange: Infinity,
            baseLayerPicker: false,
            geocoder: false,
            homeButton: false,
            infoBox: false,
            selectionIndicator: false,
            navigationHelpButton: false,
            timeline: false,
            animation: false,
            sceneModePicker: false,
            fullscreenButton: false,
            baseLayer: false,     // Disable any base layer
            globe: false,         // Disable the earth entirely
            skyAtmosphere: false, // Remove atmosphere
            skyBox: false         // Remove star background
        });

        // Set the background to a solid dark color (the 'blank canvas')
        viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#0a0a0c');

        // Hide credits
        (viewer.cesiumWidget.creditContainer as HTMLElement).style.display = 'none';

        // Create PolylineCollection for lines
        const polylineCollection = new Cesium.PolylineCollection();
        viewer.scene.primitives.add(polylineCollection);
        polylineCollectionRef.current = polylineCollection;

        viewerRef.current = viewer;

        // Initial camera position
        viewer.camera.setView({
            destination: Cesium.Cartesian3.fromDegrees(0, 0, 20000000), // Far view
        });

        // Listen for camera-move events from HUD
        const moveHandler = (e: any) => {
            const direction = e.detail;
            const camera = viewer.camera;
            const amount = camera.positionCartographic.height * 0.1; // 10% of height per step

            switch (direction) {
                case 'up': camera.moveUp(amount); break;
                case 'down': camera.moveDown(amount); break;
                case 'left': camera.moveLeft(amount); break;
                case 'right': camera.moveRight(amount); break;
                case 'center':
                    camera.flyTo({
                        destination: Cesium.Cartesian3.fromDegrees(0, 0, 20000000),
                        duration: 2.0
                    });
                    break;
            }
        };

        window.addEventListener('camera-move', moveHandler);

        // Click handler
        const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction((click: any) => {
            const state = useAppStore.getState();
            
            // 1. Check if we are in "Manual Pick" mode
            if (state.isPickingLocation) {
                const cartesian = viewer.camera.pickEllipsoid(click.position);
                if (cartesian) {
                    // Manual picking disabled for flat cards right now
                    state.setPickingLocation(false);
                    return;
                }
            }

            // 2. Normal Picking (Reveal Answer or Advance)
            const pickedObject = viewer.scene.pick(click.position);
            const rs = state.reviewState;
            
            if (Cesium.defined(pickedObject) && pickedObject.id instanceof Cesium.Entity) {
                const entity = pickedObject.id;
                const nodeId = entity.id;

                if (rs.mode === 'question' && rs.nodeId === nodeId) {
                    state.revealAnswer();
                    return;
                }
            }

            // If we are in 'focusing' mode, any click transitions to the question side
            if (rs.mode === 'focusing') {
                state.setReviewMode('question');
            }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        // --- Camera Position Tracking ---
        const handleCameraMoveEnd = () => {
            const cartographic = viewer.camera.positionCartographic;
            window.dispatchEvent(new CustomEvent('cesium-camera-update', {
                detail: {
                    lat: Cesium.Math.toDegrees(cartographic.latitude),
                    lon: Cesium.Math.toDegrees(cartographic.longitude),
                    height: cartographic.height
                }
            }));
        };
        viewer.camera.moveEnd.addEventListener(handleCameraMoveEnd);

        // --- Mapillary Sync Cone ---
        const coneCanvas = document.createElement('canvas');
        coneCanvas.width = 128;
        coneCanvas.height = 128;
        const ctx = coneCanvas.getContext('2d')!;
        ctx.fillStyle = 'rgba(59, 130, 246, 0.6)'; // Blue cone
        ctx.beginPath();
        ctx.moveTo(64, 64);
        ctx.arc(64, 64, 64, -Math.PI/2 - Math.PI/4, -Math.PI/2 + Math.PI/4, false); // 90 degree FOV pointing North
        ctx.lineTo(64, 64);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = '#ef4444'; // Red dot
        ctx.arc(64, 64, 8, 0, Math.PI * 2);
        ctx.fill();

        const mapillaryConeEntity = viewer.entities.add({
            id: 'mapillary-cone',
            position: Cesium.Cartesian3.fromDegrees(0, 0, 0),
            billboard: {
                image: coneCanvas,
                width: 128,
                height: 128,
                rotation: 0,
                alignedAxis: Cesium.Cartesian3.UNIT_Z,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                show: false,
            }
        });

        const handleMapillarySync = (e: any) => {
            const { lat, lon, bearing } = e.detail;
            if (mapillaryConeEntity.billboard) {
                mapillaryConeEntity.position = Cesium.Cartesian3.fromDegrees(lon, lat, 10) as any;
                mapillaryConeEntity.billboard.show = true as any;
                mapillaryConeEntity.billboard.rotation = Cesium.Math.toRadians(-bearing) as any;
            }
        };

        const handleMapillaryClose = () => {
            if (mapillaryConeEntity.billboard) {
                mapillaryConeEntity.billboard.show = false as any;
            }
        };

        window.addEventListener('mapillary-sync', handleMapillarySync);
        window.addEventListener('mapillary-close', handleMapillaryClose);
        // ---------------------------

        return () => {
            viewer.camera.moveEnd.removeEventListener(handleCameraMoveEnd);
            window.removeEventListener('camera-move', moveHandler);
            window.removeEventListener('mapillary-sync', handleMapillarySync);
            window.removeEventListener('mapillary-close', handleMapillaryClose);
            handler.destroy();
            viewer.destroy();
            viewerRef.current = null;
        };
    }, []);

    // Sync nodes to entities
    useEffect(() => {
        const viewer = viewerRef.current;
        if (!viewer) return;

        const currentIds = new Set(nodes.map(n => n.id));
        
        // Remove entities no longer pins
        entityMapRef.current.forEach((entity, id) => {
            if (!currentIds.has(id)) {
                viewer.entities.remove(entity);
                entityMapRef.current.delete(id);
            }
        });

        nodes.forEach(node => {
            const baseGPS = { lat: 0, lon: 0 }; // Temporary fallback until store handles GPS geocoding
            
            const lon = baseGPS.lon + (node.position.x * 0.0001);
            const lat = baseGPS.lat + (node.position.z * 0.0001);
            const alt = node.position.y || 0;

            const position = Cesium.Cartesian3.fromDegrees(lon, lat, alt);
            const cesiumColor = Cesium.Color.fromRgba(0xeab308ff); // Flat yellow default

            if (entityMapRef.current.has(node.id)) {
                const entity = entityMapRef.current.get(node.id)!;
                entity.position = position as any;
                
                // Refresh visuals to front content (base state)
                if (entity.label) entity.label.text = node.content as any;
                
                const updateVisuals = async () => {
                    const isAnswerMode = reviewState.mode === 'answer' && reviewState.nodeId === node.id;
                    let imgUrl = null;
                    if (isAnswerMode) {
                        imgUrl = await getCustomLocationImage(node.id);
                    }
                    if (!imgUrl) {
                        imgUrl = await getCustomImage(node.id) || await fetchWikipediaImage(node.wikiSearchTerm || node.content, node.wikiOffset || 0);
                    }
                    if (imgUrl && entity.billboard) {
                        const img = new Image();
                        img.crossOrigin = "anonymous";
                        img.onload = () => {
                            const newCanvas = createCardCanvas(node.content, cesiumColor, img);
                            if (entity.billboard) (entity.billboard.image as any) = newCanvas;
                            viewer.scene.requestRender();
                        };
                        img.src = imgUrl;
                    } else if (entity.billboard) {
                        const newCanvas = createCardCanvas(node.content, cesiumColor);
                        (entity.billboard.image as any) = newCanvas;
                        viewer.scene.requestRender();
                    }
                };
                updateVisuals();
            } else {
                const entity = createNodeEntity(node, position, cesiumColor);
                viewer.entities.add(entity);
                entityMapRef.current.set(node.id, entity);
            }
        });

        // Update Lines (using PolylineCollection for performance)
        const polylineCollection = polylineCollectionRef.current;
        if (polylineCollection) {
            polylineCollection.removeAll();
            
            // Build adjacency map for sentence lines
            const sentenceGroups = new Map<string, string[]>();
            nodes.forEach(n => {
                if (n.sentenceId) {
                    if (!sentenceGroups.has(n.sentenceId)) sentenceGroups.set(n.sentenceId, []);
                    sentenceGroups.get(n.sentenceId)!.push(n.id);
                }
            });

            sentenceGroups.forEach((nodeIds) => {
                // Connect in sequence
                for (let i = 0; i < nodeIds.length - 1; i++) {
                    const e1 = entityMapRef.current.get(nodeIds[i]);
                    const e2 = entityMapRef.current.get(nodeIds[i+1]);
                    if (e1 && e2) {
                        const p1 = e1.position?.getValue(Cesium.JulianDate.now());
                        const p2 = e2.position?.getValue(Cesium.JulianDate.now());
                        if (p1 && p2) {
                            polylineCollection.add({
                                positions: [p1, p2],
                                width: 4.0, // Thick lines for same sentence
                                material: Cesium.Material.fromType('Color', {
                                    color: Cesium.Color.fromAlpha(Cesium.Color.WHITE, 0.4)
                                })
                            });
                        }
                    }
                }
            });
        }

    }, [nodes]);

    // Handle Review State
    useEffect(() => {
        const viewer = viewerRef.current;
        if (!viewer) return;

        const handleRS = async () => {
            const rs = reviewState;
            const prevRs = prevReviewStateRef.current;
            prevReviewStateRef.current = rs;

            if (rs.mode === 'idle') {
                // Show all
                entityMapRef.current.forEach(e => { e.show = true; });
                return;
            }

            const targetNode = nodes.find(n => n.id === rs.nodeId);
            const targetEntity = entityMapRef.current.get(rs.nodeId);
            if (!targetNode || !targetEntity) return;

            if (rs.mode === 'focusing' || rs.mode === 'question' || rs.mode === 'answer') {
                // Dim all except target
                entityMapRef.current.forEach((e, id) => {
                    const isTarget = id === rs.nodeId;
                    const translucentColor = new Cesium.Color(1, 1, 1, isTarget ? 1.0 : 0.2);
                    if (e.billboard) e.billboard.color = translucentColor as any;
                    if (e.label) e.label.fillColor = (isTarget ? Cesium.Color.WHITE : Cesium.Color.fromAlpha(Cesium.Color.WHITE, 0.2)) as any;
                });

                if (rs.mode === 'focusing') {
                    const pos = targetEntity.position?.getValue(Cesium.JulianDate.now());
                    if (pos) {
                        const isFinalTarget = useAppStore.getState().getDueNodes(useAppStore.getState().activeReviewHashtag).some(dn => dn.id === rs.nodeId);
                        viewer.scene.requestRenderMode = false;
                        viewer.camera.flyTo({
                            destination: flyToOffset(pos, 500),
                            duration: isFinalTarget ? 1.5 : 0.7,
                            complete: () => { viewer.scene.requestRenderMode = true; },
                            cancel: () => { viewer.scene.requestRenderMode = true; }
                        });
                    }
                }

                // Card flipping logic: Redraw target card if in answer mode
                if (targetEntity && targetNode) {
                    const isAnswerMode = rs.mode === 'answer';
                    const textToShow = isAnswerMode ? (targetNode.backContent || targetNode.content) : targetNode.content;
                    
                    // We need the original color. Currently it's 0xeab308ff (flat yellow) in the sync effect.
                    const cesiumColor = Cesium.Color.fromRgba(0xeab308ff);
                    
                    // Try to get the image if it exists on the entity already
                    // This is a bit tricky because the image on the billboard is a Canvas
                    // We'll just redraw it. If it had an image, it might be lost unless we re-fetch or store it.
                    // For now, let's just update the text content.
                    if (targetEntity.label) (targetEntity.label.text as any) = textToShow;
                    
                    let imgUrl = null;
                    if (isAnswerMode) {
                        imgUrl = await getCustomLocationImage(targetNode.id);
                    }
                    if (!imgUrl) {
                        imgUrl = await getCustomImage(targetNode.id) || await fetchWikipediaImage(targetNode.wikiSearchTerm || targetNode.content, targetNode.wikiOffset || 0);
                    }
                    if (imgUrl) {
                        const img = new Image();
                        img.crossOrigin = "anonymous";
                        img.onload = () => {
                            const newCanvas = createCardCanvas(textToShow, cesiumColor, img);
                            if (targetEntity.billboard) (targetEntity.billboard.image as any) = newCanvas;
                            viewer.scene.requestRender();
                        };
                        img.src = imgUrl;
                    } else {
                        const newCanvas = createCardCanvas(textToShow, cesiumColor);
                        if (targetEntity.billboard) (targetEntity.billboard.image as any) = newCanvas;
                        viewer.scene.requestRender();
                    }
                }
            }
        };

        handleRS();
    }, [reviewState, nodes]);

    const createNodeEntity = (node: KnowledgeNode, position: Cesium.Cartesian3, color: Cesium.Color) => {
        const canvas = createCardCanvas(node.content, color);
        
        const entity = new Cesium.Entity({
            id: node.id,
            position: position,
            billboard: {
                image: canvas,
                verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                width: 160,
                height: 120,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
            },
            label: {
                text: node.content,
                font: '14px Inter, sans-serif',
                verticalOrigin: Cesium.VerticalOrigin.TOP,
                pixelOffset: new Cesium.Cartesian2(0, 10),
                fillColor: Cesium.Color.WHITE,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                showBackground: true,
                backgroundColor: new Cesium.Color(0, 0, 0, 0.5),
                backgroundPadding: new Cesium.Cartesian2(7, 5),
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
            }
        });

        // Async image update
        const updateImage = async () => {
             try {
                let imageUrl = await getCustomImage(node.id);
                // Also check if we should show the location image (though createNodeEntity is usually for the front)
                // But for the sake of consistency, we'll stick to front image here.
                if (!imageUrl) {
                    imageUrl = await fetchWikipediaImage(node.wikiSearchTerm || node.content, node.wikiOffset || 0);
                }
                if (imageUrl && entity.billboard) {
                    // Update billboard with new image
                    // We'll redraw the canvas with the image
                    const img = new Image();
                    img.crossOrigin = "anonymous";
                    img.onload = () => {
                        const newCanvas = createCardCanvas(node.content, color, img);
                        if (entity.billboard) (entity.billboard.image as any) = newCanvas;
                        viewerRef.current?.scene.requestRender();
                    };
                    img.src = imageUrl;
                }
            } catch (e) {
                console.error("Image load fail", e);
            }
        };
        updateImage();

        return entity;
    };

    const createCardCanvas = (text: string, bgColor: Cesium.Color, img?: HTMLImageElement): HTMLCanvasElement => {
        const canvas = document.createElement('canvas');
        canvas.width = NODE_WIDTH_PX;
        canvas.height = NODE_HEIGHT_PX;
        const ctx = canvas.getContext('2d')!;

        // Draw rounded rect
        const r = 20;
        ctx.fillStyle = bgColor.toCssColorString();
        ctx.beginPath();
        ctx.moveTo(r, 0); ctx.lineTo(canvas.width - r, 0); ctx.quadraticCurveTo(canvas.width, 0, canvas.width, r);
        ctx.lineTo(canvas.width, canvas.height - r); ctx.quadraticCurveTo(canvas.width, canvas.height, canvas.width - r, canvas.height);
        ctx.lineTo(r, canvas.height); ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - r);
        ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.closePath();
        ctx.fill();

        if (img) {
            // Draw image on left half
            const size = canvas.height * 0.8;
            ctx.drawImage(img, 20, (canvas.height - size) / 2, size, size);
        }

        return canvas;
    };

    const flyToOffset = (pos: Cesium.Cartesian3, distance: number): Cesium.Cartesian3 => {
        // Simple vertical offset for now
        const cartographic = Cesium.Cartographic.fromCartesian(pos);
        return Cesium.Cartesian3.fromRadians(
            cartographic.longitude,
            cartographic.latitude,
            cartographic.height + distance
        );
    };

    return (
        <div 
            ref={containerRef} 
            style={{ width: '100%', height: '100%', background: '#000' }} 
        />
    );
};

export default CesiumCanvas;
