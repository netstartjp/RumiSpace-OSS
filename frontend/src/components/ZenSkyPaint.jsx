import React, { useState, useEffect, useRef } from 'react';
import './ZenSkyPaint.css';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

const ZenSkyPaint = ({ onClose }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    
    // Refs
    const canvasContainerRef = useRef(null);
    const canvasWrapperRef = useRef(null);
    const fileInputRef = useRef(null);
    const projectInputRef = useRef(null);
    
    // UI State
    const [layers, setLayers] = useState([]);
    const [activeLayerIndex, setActiveLayerIndex] = useState(0);
    const [currentTool, setCurrentTool] = useState('pen');
    const [previousTool, setPreviousTool] = useState('pen');
    const [brushColor, setBrushColor] = useState('#000000');
    const [brushSize, setBrushSize] = useState(5);
    const [smoothingFactor, setSmoothingFactor] = useState(1.0);
    const [currentBrushType, setCurrentBrushType] = useState('pen-fine');
    const [canvasWidth, setCanvasWidth] = useState(800);
    const [canvasHeight, setCanvasHeight] = useState(600);
    const [scale, setScale] = useState(1.0);
    const [offsetX, setOffsetX] = useState(0);
    const [offsetY, setOffsetY] = useState(0);
    
    // Undo/Redo State
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);

    // New Canvas Modal State
    const [showNewCanvasModal, setShowNewCanvasModal] = useState(false);
    const [presetResolution, setPresetResolution] = useState('custom');
    const [newWidth, setNewWidth] = useState(800);
    const [newHeight, setNewHeight] = useState(600);
    const [busyAction, setBusyAction] = useState(null);

    // Internal state references
    const stateRef = useRef({
        isDrawing: false,
        isPanning: false,
        lastX: 0,
        lastY: 0,
        smoothedPoint: { x: 0, y: 0 },
        panStart: { x: 0, y: 0 },
        pinchStart: { distance: 0, midPoint: { x: 0, y: 0 } },
        layers: [], 
        activeLayerIndex: 0,
        currentTool: 'pen',
        previousTool: 'pen',
        brushColor: '#000000',
        brushSize: 5,
        smoothingFactor: 1.0,
        currentBrushType: 'pen-fine',
        canvasWidth: 800,
        canvasHeight: 600,
        scale: 1.0,
        offsetX: 0,
        offsetY: 0
    });

    const updateViewportForSize = (w, h) => {
        if (canvasContainerRef.current) {
            const containerRect = canvasContainerRef.current.getBoundingClientRect();
            const padding = 0.95;
            const scaleX = containerRect.width / w;
            const scaleY = containerRect.height / h;
            const newScale = Math.min(scaleX, scaleY) * padding;
            setScale(newScale);
            setOffsetX((containerRect.width - (w * newScale)) / 2);
            setOffsetY((containerRect.height - (h * newScale)) / 2);
        }
    };

    // Sync stateRef
    useEffect(() => {
        stateRef.current.activeLayerIndex = activeLayerIndex;
        stateRef.current.layers = layers;
        stateRef.current.currentTool = currentTool;
        stateRef.current.previousTool = previousTool;
        stateRef.current.brushColor = brushColor;
        stateRef.current.brushSize = brushSize;
        stateRef.current.smoothingFactor = smoothingFactor;
        stateRef.current.currentBrushType = currentBrushType;
        stateRef.current.canvasWidth = canvasWidth;
        stateRef.current.canvasHeight = canvasHeight;
        stateRef.current.scale = scale;
        stateRef.current.offsetX = offsetX;
        stateRef.current.offsetY = offsetY;
        
        if (layers[activeLayerIndex]) {
            setCanUndo(layers[activeLayerIndex].undoStack.length > 0);
            setCanRedo(layers[activeLayerIndex].redoStack.length > 0);
        }
    }, [activeLayerIndex, layers, currentTool, previousTool, brushColor, brushSize, smoothingFactor, currentBrushType, canvasWidth, canvasHeight, scale, offsetX, offsetY]);

    useEffect(() => {
        initCanvas(800, 600);
        
        const handleUp = () => stopPanAndDraw();
        const handleMove = (e) => handleGlobalMove(e);

        window.addEventListener('mouseup', handleUp);
        window.addEventListener('mousemove', handleMove);
        window.addEventListener('touchend', handleUp);
        window.addEventListener('touchmove', handleMove, { passive: false });

        return () => {
            window.removeEventListener('mouseup', handleUp);
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('touchend', handleUp);
            window.removeEventListener('touchmove', handleMove);
        };
    }, []);

    // Update Transform
    useEffect(() => {
        if (canvasWrapperRef.current) {
            canvasWrapperRef.current.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
            canvasWrapperRef.current.style.width = `${canvasWidth}px`;
            canvasWrapperRef.current.style.height = `${canvasHeight}px`;
        }
    }, [offsetX, offsetY, scale, canvasWidth, canvasHeight]);

    // Handle Resolution Preset Change
    useEffect(() => {
        if (presetResolution !== 'custom') {
            const [w, h] = presetResolution.split('x').map(Number);
            setNewWidth(w);
            setNewHeight(h);
        }
    }, [presetResolution]);

    const initCanvas = (w, h) => {
        setCanvasWidth(w);
        setCanvasHeight(h);
        updateViewportForSize(w, h);

        const bgCanvas = document.createElement('canvas');
        bgCanvas.width = w;
        bgCanvas.height = h;
        const bgCtx = bgCanvas.getContext('2d', { willReadFrequently: true });
        bgCtx.fillStyle = 'white';
        bgCtx.fillRect(0, 0, w, h);
        
        const bgLayer = {
            canvas: bgCanvas,
            ctx: bgCtx,
            name: '背景',
            visible: true,
            id: Date.now() - 1,
            undoStack: [],
            redoStack: []
        };

        const l1Canvas = document.createElement('canvas');
        l1Canvas.width = w;
        l1Canvas.height = h;
        const l1Ctx = l1Canvas.getContext('2d', { willReadFrequently: true });
        
        const l1 = {
            canvas: l1Canvas,
            ctx: l1Ctx,
            name: 'レイヤー 1',
            visible: true,
            id: Date.now(),
            undoStack: [],
            redoStack: []
        };

        setLayers([bgLayer, l1]);
        setActiveLayerIndex(1);
        
        stateRef.current.layers = [bgLayer, l1];
        stateRef.current.activeLayerIndex = 1;

        if (canvasWrapperRef.current) {
            canvasWrapperRef.current.innerHTML = '';
            canvasWrapperRef.current.appendChild(bgCanvas);
            canvasWrapperRef.current.appendChild(l1Canvas);
            updateCanvasOrder([bgLayer, l1]);
        }
    };

    const createNewCanvas = () => {
        if (confirm(t('Create new canvas? Unsaved changes will be lost.'))) {
            initCanvas(newWidth, newHeight);
            setShowNewCanvasModal(false);
        }
    };

    const updateCanvasOrder = (currentLayers) => {
        currentLayers.forEach((layer, index) => {
            layer.canvas.style.zIndex = index;
            layer.canvas.style.position = 'absolute';
            layer.canvas.style.top = '0';
            layer.canvas.style.left = '0';
        });
    };

    const addNewLayer = () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        
        const newLayer = {
            canvas: canvas,
            ctx: ctx,
            name: `レイヤー ${layers.length}`,
            visible: true,
            id: Date.now(),
            undoStack: [],
            redoStack: []
        };

        const newLayers = [...layers, newLayer];
        setLayers(newLayers);
        setActiveLayerIndex(newLayers.length - 1);
        
        if (canvasWrapperRef.current) {
            canvasWrapperRef.current.appendChild(canvas);
            updateCanvasOrder(newLayers);
        }
    };

    const removeLayer = () => {
        if (activeLayerIndex === 0) {
            alert(t('Cannot delete background layer.'));
            return;
        }
        if (layers.length <= 2) {
            alert(t('Cannot delete the last drawing layer.'));
            return;
        }

        const layerToRemove = layers[activeLayerIndex];
        if (canvasWrapperRef.current && layerToRemove.canvas.parentNode === canvasWrapperRef.current) {
            canvasWrapperRef.current.removeChild(layerToRemove.canvas);
        }

        const newLayers = layers.filter((_, i) => i !== activeLayerIndex);
        setLayers(newLayers);
        setActiveLayerIndex(Math.min(activeLayerIndex, newLayers.length - 1));
        updateCanvasOrder(newLayers);
    };

    const toggleLayerVisibility = (index) => {
        const newLayers = [...layers];
        newLayers[index].visible = !newLayers[index].visible;
        newLayers[index].canvas.style.visibility = newLayers[index].visible ? 'visible' : 'hidden';
        setLayers(newLayers);
    };

    const undo = () => {
        const activeLayer = layers[activeLayerIndex];
        if (!activeLayer || activeLayer.undoStack.length === 0) return;

        const currentState = activeLayer.ctx.getImageData(0, 0, canvasWidth, canvasHeight);
        activeLayer.redoStack.push(currentState);
        
        const lastState = activeLayer.undoStack.pop();
        activeLayer.ctx.putImageData(lastState, 0, 0);
        
        setLayers([...layers]);
    };

    const redo = () => {
        const activeLayer = layers[activeLayerIndex];
        if (!activeLayer || activeLayer.redoStack.length === 0) return;

        const currentState = activeLayer.ctx.getImageData(0, 0, canvasWidth, canvasHeight);
        activeLayer.undoStack.push(currentState);
        
        const nextState = activeLayer.redoStack.pop();
        activeLayer.ctx.putImageData(nextState, 0, 0);
        
        setLayers([...layers]);
    };

    // --- Core Logic ---

    const getMousePos = (evt) => {
        const rect = canvasWrapperRef.current.getBoundingClientRect();
        const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
        const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;

        return {
            x: (clientX - rect.left) / stateRef.current.scale,
            y: (clientY - rect.top) / stateRef.current.scale
        };
    };

    const hexToRgba = (hex) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16),
            a: 255
        } : null;
    };

    const rgbaToHex = (r, g, b) => {
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    };

    const pickColor = (x, y) => {
        const s = stateRef.current;
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = s.canvasWidth;
        tempCanvas.height = s.canvasHeight;
        const tempCtx = tempCanvas.getContext('2d');

        s.layers.forEach(layer => {
            if (layer.visible) tempCtx.drawImage(layer.canvas, 0, 0);
        });

        const pixel = tempCtx.getImageData(x, y, 1, 1).data;
        const hex = rgbaToHex(pixel[0], pixel[1], pixel[2]);
        setBrushColor(hex);
        setCurrentTool(s.previousTool);
    };

    const bucketFill = (startX, startY) => {
        const s = stateRef.current;
        const activeLayer = s.layers[s.activeLayerIndex];
        const ctx = activeLayer.ctx;
        const width = s.canvasWidth;
        const height = s.canvasHeight;
        
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;

        const startPos = (startY * width + startX) * 4;
        const startR = data[startPos];
        const startG = data[startPos + 1];
        const startB = data[startPos + 2];
        const startA = data[startPos + 3];

        const fillRgba = hexToRgba(s.brushColor);

        if (startR === fillRgba.r && startG === fillRgba.g && startB === fillRgba.b && startA === fillRgba.a) {
            return;
        }

        const pixelStack = [[startX, startY]];
        const matchStartColor = (pos) => {
            return data[pos] === startR && data[pos + 1] === startG && data[pos + 2] === startB && data[pos + 3] === startA;
        };

        const colorPixel = (pos) => {
            data[pos] = fillRgba.r;
            data[pos + 1] = fillRgba.g;
            data[pos + 2] = fillRgba.b;
            data[pos + 3] = fillRgba.a;
        };

        while (pixelStack.length) {
            let [x, y] = pixelStack.pop();
            let currentPos = (y * width + x) * 4;
            
            while (y >= 0 && matchStartColor(currentPos)) {
                y--;
                currentPos -= width * 4;
            }
            y++;
            currentPos += width * 4;
            
            let reachLeft = false;
            let reachRight = false;
            
            while (y < height && matchStartColor(currentPos)) {
                colorPixel(currentPos);
                
                if (x > 0) {
                    if (matchStartColor(currentPos - 4)) {
                        if (!reachLeft) {
                            pixelStack.push([x - 1, y]);
                            reachLeft = true;
                        }
                    } else if (reachLeft) {
                        reachLeft = false;
                    }
                }
                
                if (x < width - 1) {
                    if (matchStartColor(currentPos + 4)) {
                        if (!reachRight) {
                            pixelStack.push([x + 1, y]);
                            reachRight = true;
                        }
                    } else if (reachRight) {
                        reachRight = false;
                    }
                }
                
                y++;
                currentPos += width * 4;
            }
        }
        
        ctx.putImageData(imageData, 0, 0);
    };

    const startDrawing = (e) => {
        if (e.touches && e.touches.length > 1) return;
        
        const s = stateRef.current;
        const pos = getMousePos(e);
        s.isDrawing = true;
        s.lastX = Math.floor(pos.x);
        s.lastY = Math.floor(pos.y);
        s.smoothedPoint = { x: pos.x, y: pos.y };

        const activeLayer = s.layers[s.activeLayerIndex];
        
        if (!activeLayer) return;

        if (!activeLayer.visible || s.activeLayerIndex === 0) {
            if (s.currentTool === 'eyedropper') pickColor(s.lastX, s.lastY);
            return;
        }

        // Undo Snapshot
        if (['pen', 'eraser', 'bucket'].includes(s.currentTool)) {
            const imageData = activeLayer.ctx.getImageData(0, 0, s.canvasWidth, s.canvasHeight);
            activeLayer.undoStack.push(imageData);
            activeLayer.redoStack = [];
            if (activeLayer.undoStack.length > 20) activeLayer.undoStack.shift();
            setCanUndo(true);
            setCanRedo(false);
        }

        if (s.currentTool === 'bucket') {
            bucketFill(s.lastX, s.lastY);
            s.isDrawing = false;
        } else if (s.currentTool === 'eyedropper') {
            pickColor(s.lastX, s.lastY);
            s.isDrawing = false;
        }
    };

    const draw = (e) => {
        const s = stateRef.current;
        if (!s.isDrawing) return;
        
        const activeLayer = s.layers[s.activeLayerIndex];
        if (!activeLayer || !activeLayer.visible) return;

        const realPos = getMousePos(e);
        
        // Smoothing
        s.smoothedPoint.x += (realPos.x - s.smoothedPoint.x) * s.smoothingFactor;
        s.smoothedPoint.y += (realPos.y - s.smoothedPoint.y) * s.smoothingFactor;
        
        const pos = s.smoothedPoint;
        const ctx = activeLayer.ctx;

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = 1.0;

        if (s.currentTool === 'pen') {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = s.brushColor;
            ctx.fillStyle = s.brushColor;
            ctx.lineWidth = s.brushSize;
            
            switch (s.currentBrushType) {
                // ... (Keep existing brush logic) ...
                case 'pen-fine': ctx.lineWidth = s.brushSize * 0.5; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'pen-medium': ctx.lineWidth = s.brushSize; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'pen-bold': ctx.lineWidth = s.brushSize * 1.5; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'pen-gel': ctx.lineWidth = s.brushSize * 0.8; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'pen-ink': ctx.lineWidth = s.brushSize * 0.9; ctx.shadowBlur = s.brushSize * 0.1; ctx.shadowColor = s.brushColor; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); ctx.shadowBlur = 0; break;
                
                case 'marker-soft': ctx.lineWidth = s.brushSize * 1.2; ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'marker-hard': ctx.lineWidth = s.brushSize * 1.2; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'marker-chisel':
                    ctx.lineWidth = s.brushSize * 1.5; ctx.globalAlpha = 0.7; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
                    const angleChisel = Math.atan2(pos.y - s.lastY, pos.x - s.lastX);
                    const halfChisel = ctx.lineWidth / 2;
                    const offXChisel = halfChisel * Math.sin(angleChisel);
                    const offYChisel = halfChisel * Math.cos(angleChisel);
                    ctx.beginPath(); ctx.moveTo(s.lastX - offXChisel, s.lastY + offYChisel); ctx.lineTo(s.lastX + offXChisel, s.lastY - offYChisel); ctx.lineTo(pos.x + offXChisel, pos.y - offYChisel); ctx.lineTo(pos.x - offXChisel, pos.y + offYChisel); ctx.fill();
                    break;
                case 'marker-bleed': ctx.lineWidth = s.brushSize; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); ctx.globalAlpha = 0.1; ctx.lineWidth = s.brushSize * 1.5; ctx.stroke(); break;

                case 'airbrush-fine': case 'airbrush-wide': case 'airbrush-soft-edge': case 'airbrush-grainy':
                    let density = 10; let radiusMult = 1.0; let alpha = 0.05;
                    if (s.currentBrushType === 'airbrush-wide') { density = 12; radiusMult = 1.2; alpha = 0.03; }
                    else if (s.currentBrushType === 'airbrush-soft-edge') { density = 15; radiusMult = 1.5; alpha = 0.05; }
                    else if (s.currentBrushType === 'airbrush-grainy') { density = 8; radiusMult = 0.9; alpha = 0.1; }
                    for (let i = 0; i < density; i++) {
                        const angle = Math.random() * Math.PI * 2;
                        const radius = Math.random() * s.brushSize * radiusMult;
                        ctx.globalAlpha = alpha;
                        ctx.beginPath(); ctx.arc(pos.x + Math.cos(angle) * radius, pos.y + Math.sin(angle) * radius, s.brushSize / 6, 0, Math.PI * 2); ctx.fill();
                    }
                    break;

                case 'chalk-rough': case 'chalk-smooth': case 'chalk-dusty': case 'chalk-pastel':
                case 'crayon-waxy': case 'crayon-grainy': case 'crayon-oil': case 'crayon-sketch':
                    ctx.globalAlpha = 0.7;
                    if (s.currentBrushType.includes('smooth') || s.currentBrushType.includes('oil')) ctx.globalAlpha = 0.9;
                    const jitter = s.brushSize * 0.3;
                    const strokes = s.currentBrushType.includes('rough') ? 4 : 2;
                    for(let i=0; i<strokes; i++) { ctx.beginPath(); ctx.moveTo(s.lastX + (Math.random()-0.5)*jitter, s.lastY + (Math.random()-0.5)*jitter); ctx.lineTo(pos.x + (Math.random()-0.5)*jitter, pos.y + (Math.random()-0.5)*jitter); ctx.stroke(); }
                    break;

                case 'watercolor-wet': case 'watercolor-dry': case 'watercolor-wash': case 'watercolor-blot':
                    ctx.globalAlpha = 0.1;
                    if (s.currentBrushType === 'watercolor-dry') ctx.globalAlpha = 0.6;
                    const wcSpread = s.brushSize * 0.8;
                    if (s.currentBrushType === 'watercolor-wash') { ctx.lineWidth = s.brushSize * 2; ctx.globalAlpha = 0.05; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); } 
                    else { for(let i=0; i<3; i++) { const off = wcSpread * Math.random(); const ang = Math.random() * Math.PI * 2; ctx.beginPath(); ctx.arc(pos.x + Math.cos(ang)*off, pos.y + Math.sin(ang)*off, s.brushSize/2, 0, Math.PI*2); ctx.fill(); } }
                    break;

                case 'calligraphy-flat':
                    const bw = s.brushSize * 1.5; const ang = Math.atan2(pos.y - s.lastY, pos.x - s.lastX); const hw = bw / 2; const ox = hw * Math.sin(ang); const oy = hw * Math.cos(ang);
                    ctx.beginPath(); ctx.moveTo(s.lastX - ox, s.lastY + oy); ctx.lineTo(s.lastX + ox, s.lastY - oy); ctx.lineTo(pos.x + ox, pos.y - oy); ctx.lineTo(pos.x - ox, pos.y + oy); ctx.fill(); break;
                case 'calligraphy-round': ctx.lineWidth = s.brushSize; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'calligraphy-brush': ctx.lineWidth = s.brushSize * (1 + Math.sin(Date.now() * 0.01) * 0.5); ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;
                case 'calligraphy-italic': ctx.lineWidth = s.brushSize; ctx.lineCap='butt'; ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); break;

                case 'dot-small': case 'dot-large': case 'dot-scatter': case 'dot-stipple': case 'sponge': case 'splatter': case 'texture': case 'noise-brush': case 'spray-fine': case 'spray-medium': case 'spray-wide':
                    let count = 5; let range = s.brushSize; let size = s.brushSize * 0.1;
                    if (s.currentBrushType.includes('spray')) { count = 20; size = s.brushSize * 0.1; ctx.globalAlpha = 0.05; }
                    if (s.currentBrushType === 'splatter') { count = 10; range = s.brushSize * 1.5; }
                    if (s.currentBrushType === 'sponge') { count = 15; ctx.globalAlpha = 0.6; }
                    if (s.currentBrushType === 'dot-small') { count = 1; range = 0; }
                    for(let i=0; i<count; i++) { const r = Math.random() * range; const a = Math.random() * Math.PI * 2; ctx.beginPath(); ctx.arc(pos.x + Math.cos(a)*r, pos.y + Math.sin(a)*r, size, 0, Math.PI*2); ctx.fill(); }
                    break;

                case 'pixel-brush': ctx.lineCap = 'square'; ctx.fillRect(Math.floor(pos.x), Math.floor(pos.y), s.brushSize, s.brushSize); break;
                case 'dashed-line': ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke(); ctx.setLineDash([]); break;
                case 'glow': ctx.globalCompositeOperation = 'lighter'; ctx.shadowBlur = s.brushSize * 2; ctx.shadowColor = s.brushColor; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(pos.x, pos.y, s.brushSize/2, 0, Math.PI*2); ctx.fill(); ctx.shadowBlur = 0; break;
                case 'star-stamp': ctx.beginPath(); ctx.arc(pos.x, pos.y, s.brushSize/2, 0, Math.PI*2); ctx.fill(); break;

                default: ctx.beginPath(); ctx.moveTo(s.lastX, s.lastY); ctx.lineTo(pos.x, pos.y); ctx.stroke();
            }

        } else if (s.currentTool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.lineWidth = s.brushSize;
            ctx.beginPath();
            ctx.moveTo(s.lastX, s.lastY);
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
        }

        s.lastX = pos.x;
        s.lastY = pos.y;
    };

    const stopPanAndDraw = () => {
        stateRef.current.isDrawing = false;
        stateRef.current.isPanning = false;
        if (canvasContainerRef.current) canvasContainerRef.current.style.cursor = 'default';
        
        // Auto-save debounced? For now user must click save.
    };

    const handleGlobalMove = (e) => {
        const s = stateRef.current;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        if (s.isPanning) {
            e.preventDefault();
            const dx = clientX - s.panStart.x;
            const dy = clientY - s.panStart.y;
            setOffsetX(dx);
            setOffsetY(dy);
        }
        if (s.isDrawing) {
            draw(e);
        }
    };

    const startPan = (e) => {
        if (e.target === canvasContainerRef.current) {
            e.preventDefault();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            
            stateRef.current.isPanning = true;
            stateRef.current.panStart.x = clientX - offsetX;
            stateRef.current.panStart.y = clientY - offsetY;
            canvasContainerRef.current.style.cursor = 'grabbing';
        }
    };

    const handleWheelZoom = (e) => {
        e.preventDefault();
        
        const scaleAmount = 0.1;
        let newScale = scale;
        
        if (e.deltaY < 0) {
            newScale += scaleAmount;
        } else {
            newScale -= scaleAmount;
        }
        newScale = Math.max(0.1, Math.min(newScale, 10));

        const rect = canvasContainerRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const newOffsetX = offsetX - (mouseX - offsetX) * (newScale / scale - 1);
        const newOffsetY = offsetY - (mouseY - offsetY) * (newScale / scale - 1);
        
        setScale(newScale);
        setOffsetX(newOffsetX);
        setOffsetY(newOffsetY);
    };
    
    
// Actions
const mergeVisibleLayers = async (fillColor = 'white') => {
    const mergedCanvas = document.createElement('canvas');
    mergedCanvas.width = stateRef.current.canvasWidth;
    mergedCanvas.height = stateRef.current.canvasHeight;
    const mergedCtx = mergedCanvas.getContext('2d');
    if (fillColor) {
        mergedCtx.fillStyle = fillColor;
        mergedCtx.fillRect(0, 0, mergedCanvas.width, mergedCanvas.height);
    }
    stateRef.current.layers.forEach(layer => {
        if (layer.visible) mergedCtx.drawImage(layer.canvas, 0, 0);
    });
    return new Promise((resolve) => mergedCanvas.toBlob((blob) => resolve(blob), 'image/png'));
};

const saveToCloud = async () => {
    if (!window.confirm(t('Save to Cloud?'))) return;
    if (busyAction) return;
    setBusyAction('save');

    try {
        const pngBlob = await mergeVisibleLayers('white');
        if (!pngBlob) throw new Error('merge failed');

        const formData = new FormData();
        formData.append('file', pngBlob, `paint_${Date.now()}.png`);
        formData.append('original_name', `Paint ${new Date().toLocaleString()}`);
        await axios.post('/api/cloud/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
                Authorization: `Bearer ${localStorage.getItem('token')}`
            }
        });
        alert(t('Saved to Cloud!'));
    } catch (err) {
        console.error(err);
        alert(t('Failed to save.'));
    } finally {
        setBusyAction(null);
    }
};

const saveProjectLocal = async () => {
    const layerData = layers.map(layer => ({
        name: layer.name,
        visible: layer.visible,
        imageData: layer.canvas.toDataURL('image/png')
    }));

    const project = {
        width: canvasWidth,
        height: canvasHeight,
        layers: layerData
    };

    const jsonString = JSON.stringify(project);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'drawing.zspaint';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};

const shareImage = async (platform) => {
    if (busyAction) return;
    setBusyAction('share');
    try {
        const blob = await mergeVisibleLayers('white');
        if (!blob) throw new Error('merge failed');

        const formData = new FormData();
        formData.append('file', blob, `share_${Date.now()}.png`);
        formData.append('original_name', `Shared Art ${new Date().toLocaleString()}`);

        const res = await axios.post('/api/cloud/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
                Authorization: `Bearer ${localStorage.getItem('token')}`
            }
        });

            const fileUrl = window.location.origin + '/api' + res.data.file_path;
            const text = encodeURIComponent('ZenSky Paintで描きました！ #ZenSkyPaint');
            const url = encodeURIComponent(fileUrl);

        if (platform === 'misskey') {
            window.open(`https://misskey.io/share?text=${text}&url=${url}`, '_blank');
        } else if (platform === 'zensky') {
            window.open(`https://zs.s-zensky.com/share?text=${text}&url=${url}`, '_blank');
        }
    } catch (err) {
        console.error(err);
        alert(t('Failed to upload for sharing.'));
    } finally {
        setBusyAction(null);
    }
};

const shareToSpace = async () => {
    if (busyAction) return;
    setBusyAction('share-space');
    try {
        const blob = await mergeVisibleLayers('white');
        if (!blob) throw new Error('merge failed');
        const file = new File([blob], `paint_${Date.now()}.png`, { type: 'image/png' });
        if (onClose) onClose();
        navigate('/create-post', { state: { fromPaint: { file, title: 'My Art', description: '#ZenSkyPaint' } } });
    } catch (err) {
        console.error(err);
        alert(t('Failed to save.'));
    } finally {
        setBusyAction(null);
    }
};

const handleProjectLoad = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const data = JSON.parse(event.target.result);
                const { width, height, layers: layerData } = data || {};
                if (!width || !height || !Array.isArray(layerData) || layerData.length === 0) {
                    throw new Error('invalid project');
                }

                const rebuilt = [];
                for (const layer of layerData) {
                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    if (layer.imageData) {
                        await new Promise((resolve, reject) => {
                            const img = new Image();
                            img.onload = () => { ctx.clearRect(0, 0, width, height); ctx.drawImage(img, 0, 0, width, height); resolve(); };
                            img.onerror = reject;
                            img.src = layer.imageData;
                        });
                    }
                    canvas.style.visibility = layer.visible === false ? 'hidden' : 'visible';
                    rebuilt.push({
                        canvas,
                        ctx,
                        name: layer.name || 'Layer',
                        visible: layer.visible !== false,
                        id: Date.now() + Math.random(),
                        undoStack: [],
                        redoStack: []
                    });
                }

                setCanvasWidth(width);
                setCanvasHeight(height);
                updateViewportForSize(width, height);

                if (canvasWrapperRef.current) {
                    canvasWrapperRef.current.innerHTML = '';
                    rebuilt.forEach(l => canvasWrapperRef.current.appendChild(l.canvas));
                    updateCanvasOrder(rebuilt);
                }

                setLayers(rebuilt);
                const nextActive = rebuilt.length > 1 ? rebuilt.length - 1 : 0;
                setActiveLayerIndex(nextActive);
                stateRef.current.layers = rebuilt;
                stateRef.current.activeLayerIndex = nextActive;
            } catch (err) {
                console.error(err);
                alert(t('Failed to load page'));
            }
        };
        reader.readAsText(file);
    };

const handleFileLoad = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = canvasWidth;
                canvas.height = canvasHeight;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                
                // Fit image to canvas
                const scale = Math.min(canvasWidth / img.width, canvasHeight / img.height);
                const x = (canvasWidth / 2) - (img.width / 2) * scale;
                const y = (canvasHeight / 2) - (img.height / 2) * scale;
                
                ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
                
                const newLayer = {
                    canvas: canvas,
                    ctx: ctx,
                    name: file.name,
                    visible: true,
                    id: Date.now(),
                    undoStack: [],
                    redoStack: []
                };

                const newLayers = [...layers, newLayer];
                setLayers(newLayers);
                setActiveLayerIndex(newLayers.length - 1);
                
                if (canvasWrapperRef.current) {
                    canvasWrapperRef.current.appendChild(canvas);
                    updateCanvasOrder(newLayers);
                }
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    };

    return (
        <div className="paint-container">
            {/* Modal for New Canvas */}
            {showNewCanvasModal && (
                <div className="paint-modal-overlay">
                    <div className="paint-modal-content">
                        <h2>{t('Create New Canvas')}</h2>
                        <label>{t('Preset')}</label>
                        <select value={presetResolution} onChange={(e) => setPresetResolution(e.target.value)} style={{ width: '100%', marginBottom: '10px', padding: '8px' }}>
                            <option value="custom">{t('Custom')}</option>
                            <option value="1920x1080">FHD (1920x1080)</option>
                            <option value="1080x1080">Square (1080x1080)</option>
                            <option value="1024x768">Standard (1024x768)</option>
                            <option value="1080x1920">Portrait (1080x1920)</option>
                            <option value="768x1024">Portrait (768x1024)</option>
                        </select>
                        {presetResolution === 'custom' && (
                            <>
                                <label>{t('Width')}</label>
                                <input type="number" value={newWidth} onChange={(e) => setNewWidth(parseInt(e.target.value))} style={{ width: '100%', marginBottom: '10px', padding: '8px' }} />
                                <label>{t('Height')}</label>
                                <input type="number" value={newHeight} onChange={(e) => setNewHeight(parseInt(e.target.value))} style={{ width: '100%', marginBottom: '20px', padding: '8px' }} />
                            </>
                        )}
                        <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                            <button onClick={() => setShowNewCanvasModal(false)}>{t('Cancel')}</button>
                            <button onClick={createNewCanvas} style={{ backgroundColor: 'var(--primary-color)', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '4px', cursor: 'pointer' }}>{t('Create')}</button>
                        </div>
                    </div>
                </div>
            )}

            <div className="paint-toolbox">
                <div className="paint-tool-group">
                    <h3>{t('File')}</h3>
                    <button onClick={() => setShowNewCanvasModal(true)}>{t('New Canvas')}</button>
                    <button onClick={() => fileInputRef.current.click()}>{t('Load Image')}</button>
                    <input type="file" ref={fileInputRef} onChange={handleFileLoad} accept="image/*" style={{display: 'none'}} />
                    <button onClick={() => projectInputRef.current.click()}>{t('Load Project (.zspaint)')}</button>
                    <input type="file" ref={projectInputRef} onChange={handleProjectLoad} accept=".zspaint" style={{display: 'none'}} />
                    <button onClick={saveToCloud} disabled={!!busyAction}>{t('Save to Cloud')}</button>
                    <button onClick={saveProjectLocal}>{t('Save Project (.zspaint)')}</button>
                    <button onClick={() => { if (confirm(t('Close paint? Unsaved changes will be lost.'))) onClose(); }}>{t('Exit Paint')}</button>
                </div>
                
                <div className="paint-tool-group">
                    <h3>{t('Tools')}</h3>
                    <div style={{display: 'flex', gap: '5px', flexWrap: 'wrap'}}>
                        <button className={currentTool === 'pen' ? 'active' : ''} onClick={() => setCurrentTool('pen')}>{t('Pen')}</button>
                        <button className={currentTool === 'eraser' ? 'active' : ''} onClick={() => setCurrentTool('eraser')}>{t('Eraser')}</button>
                        <button className={currentTool === 'bucket' ? 'active' : ''} onClick={() => setCurrentTool('bucket')}>🪣</button>
                        <button className={currentTool === 'eyedropper' ? 'active' : ''} onClick={() => { setPreviousTool(currentTool); setCurrentTool('eyedropper'); }}>💉</button>
                        <button disabled={!canUndo} onClick={undo}>↩</button>
                        <button disabled={!canRedo} onClick={redo}>↪</button>
                    </div>
                </div>

                <div className="paint-tool-group">
                    <h3>{t('Brush Settings')}</h3>
                    <label>{t('Color')}</label>
                    <input type="color" value={brushColor} onChange={(e) => setBrushColor(e.target.value)} />
                    
                    <label>{t('Size')}: {brushSize}px</label>
                    <input type="range" min="1" max="100" value={brushSize} onChange={(e) => setBrushSize(parseInt(e.target.value))} />
                    
                    <label>{t('Smoothing')}</label>
                    <input type="range" min="0" max="95" step="5" value={(1 - smoothingFactor) * 100} onChange={(e) => setSmoothingFactor(1.0 - (e.target.value / 100))} />
                </div>
                
                <div className="paint-tool-group">
                    <h3>{t('Brush Type')}</h3>
                    <select value={currentBrushType} onChange={(e) => setCurrentBrushType(e.target.value)}>
                        <option value="pen-fine">Pen (Fine)</option>
                        <option value="pen-medium">Pen (Medium)</option>
                        <option value="pen-bold">Pen (Bold)</option>
                        <option value="pen-gel">Pen (Gel)</option>
                        <option value="pen-ink">Pen (Ink)</option>
                        <option value="marker-soft">Marker (Soft)</option>
                        <option value="marker-hard">Marker (Hard)</option>
                        <option value="marker-chisel">Marker (Chisel)</option>
                        <option value="marker-bleed">Marker (Bleed)</option>
                        <option value="airbrush-fine">Airbrush (Fine)</option>
                        <option value="airbrush-wide">Airbrush (Wide)</option>
                        <option value="airbrush-soft-edge">Airbrush (Soft)</option>
                        <option value="airbrush-grainy">Airbrush (Grainy)</option>
                        <option value="chalk-rough">Chalk (Rough)</option>
                        <option value="chalk-smooth">Chalk (Smooth)</option>
                        <option value="chalk-pastel">Chalk (Pastel)</option>
                        <option value="crayon-waxy">Crayon (Waxy)</option>
                        <option value="crayon-oil">Crayon (Oil)</option>
                        <option value="watercolor-wet">Watercolor (Wet)</option>
                        <option value="watercolor-dry">Watercolor (Dry)</option>
                        <option value="watercolor-wash">Watercolor (Wash)</option>
                        <option value="calligraphy-flat">Calligraphy (Flat)</option>
                        <option value="calligraphy-brush">Calligraphy (Brush)</option>
                        <option value="dot-stipple">Stipple</option>
                        <option value="sponge">Sponge</option>
                        <option value="splatter">Splatter</option>
                        <option value="pixel-brush">Pixel</option>
                        <option value="glow">Glow</option>
                        <option value="star-stamp">Star</option>
                    </select>
                </div>

                <div className="paint-tool-group">
                    <h3>{t('Share')}</h3>
                    <button onClick={() => shareImage('misskey')} disabled={!!busyAction}>Misskey.io</button>
                    <button onClick={() => shareImage('zensky')} disabled={!!busyAction}>zs.s-zensky.com</button>
                    <button onClick={shareToSpace} disabled={!!busyAction}>{t('Share to Space')}</button>
                </div>
            </div>

            <div 
                className="paint-canvas-container" 
                ref={canvasContainerRef}
                onMouseDown={startPan}
                onWheel={handleWheelZoom}
                onTouchStart={startPan}
            >
                <div 
                    id="paint-canvas-wrapper" 
                    ref={canvasWrapperRef}
                    onMouseDown={(e) => { e.stopPropagation(); startDrawing(e); }}
                    onTouchStart={(e) => { e.stopPropagation(); startDrawing(e); }}
                >
                    {/* Canvases injected here */}
                </div>
            </div>

            <div className="paint-layer-manager">
                <h3>{t('Layers')}</h3>
                <div className="paint-tool-group">
                    <button onClick={addNewLayer}>{t('Add Layer')}</button>
                    <button onClick={removeLayer}>{t('Delete Layer')}</button>
                </div>
                <ul id="paint-layer-list">
                    {layers.map((layer, index) => (
                        <li 
                            key={layer.id} 
                            className={index === activeLayerIndex ? 'active' : ''}
                            onClick={() => setActiveLayerIndex(index)}
                        >
                            <input 
                                type="checkbox" 
                                checked={layer.visible} 
                                onChange={(e) => toggleLayerVisibility(index)}
                                onClick={(e) => e.stopPropagation()}
                            />
                            <span>{layer.name}</span>
                        </li>
                    )).reverse()}
                </ul>
            </div>
        </div>
    );
};

export default ZenSkyPaint;
