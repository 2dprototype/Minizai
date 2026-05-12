const { ipcRenderer } = require('electron');

class PetSettingsEditor {
    constructor() {
        this.currentSettings = {};
        this.defaultSettings = {
            name: 'Pixel', species: 'cat', image: 'assets/dazai/idle.png',
            size: 180, color: '#ffffff',
            physicsEnabled: true, bounce: 0.8, gravity: 0.5,
            autoInteract: 30,
            autoStart: false,
            debugCollision: false,
            collision: { width: 0.6, height: 0.8, offsetX: 0, offsetY: 0.1, groundHeight: 0 },
            stats: { hunger: 100, happiness: 100, energy: 100 },
            showStats: false,
            showControls: false
        };
        this.init();
    }
    
    init() {
        this.loadCurrentSettings();
        this.setupEventListeners();
        this.setupNavigation();
    }
    
    setupNavigation() {
        const navItems = document.querySelectorAll('.nav-item');
        const pages = document.querySelectorAll('.settings-page');
        const title = document.getElementById('pageTitle');

        navItems.forEach(item => {
            item.addEventListener('click', () => {
                const targetPage = item.dataset.page;
                
                // Update UI
                navItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                
                pages.forEach(p => p.classList.remove('active'));
                document.getElementById(`page-${targetPage}`).classList.add('active');
                
                title.textContent = item.querySelector('span:last-child').textContent;
            });
        });
    }

    loadCurrentSettings() {
        ipcRenderer.send('request-pet-settings');
        ipcRenderer.once('send-pet-settings', (event, settings) => {
            this.currentSettings = settings || this.defaultSettings;
            if(!this.currentSettings.collision) this.currentSettings.collision = { ...this.defaultSettings.collision };
            // Ensure groundHeight exists
            if(this.currentSettings.collision.groundHeight === undefined) this.currentSettings.collision.groundHeight = 0;
            this.populateForm();
            this.updatePreview();
        });
    }
    
    populateForm() {
        const s = this.currentSettings;
        const d = this.defaultSettings;
        
        // Basic
        document.getElementById('petName').value = s.name || d.name;
        document.getElementById('petSpecies').value = s.species || d.species;
        document.getElementById('petImage').value = s.image || d.image;
        
        // Appearance
        document.getElementById('petSize').value = s.size || d.size;
        document.getElementById('sizeValue').textContent = (s.size || d.size) + 'px';
        document.getElementById('petColor').value = s.color || d.color;
        
        // Behavior
        document.getElementById('physicsEnabled').checked = s.physicsEnabled !== false;
        document.getElementById('bounceAmount').value = s.bounce ?? d.bounce;
        document.getElementById('bounceValue').textContent = s.bounce ?? d.bounce;
        document.getElementById('gravityAmount').value = s.gravity ?? d.gravity;
        document.getElementById('gravityValue').textContent = s.gravity ?? d.gravity;
        document.getElementById('autoInteract').value = s.autoInteract ?? d.autoInteract;
        
        // Collision
        document.getElementById('debugCollision').checked = s.debugCollision || false;
        document.getElementById('colWidth').value = s.collision.width;
        document.getElementById('colWidthValue').textContent = Math.round(s.collision.width * 100) + '%';
        document.getElementById('colHeight').value = s.collision.height;
        document.getElementById('colHeightValue').textContent = Math.round(s.collision.height * 100) + '%';
        document.getElementById('colOffsetX').value = s.collision.offsetX;
        document.getElementById('colOffsetXValue').textContent = s.collision.offsetX;
        document.getElementById('colOffsetY').value = s.collision.offsetY;
        document.getElementById('colOffsetYValue').textContent = s.collision.offsetY;
        document.getElementById('groundHeight').value = s.collision.groundHeight || 0;
        document.getElementById('groundHeightValue').textContent = (s.collision.groundHeight || 0) + 'px';

        // Stats
        const st = s.stats || d.stats;
        document.getElementById('statHunger').value = st.hunger;
        document.getElementById('hungerValue').textContent = st.hunger + '%';
        document.getElementById('statHappiness').value = st.happiness;
        document.getElementById('happinessValue').textContent = st.happiness + '%';
        document.getElementById('statEnergy').value = st.energy;
        document.getElementById('energyValue').textContent = st.energy + '%';
        
        // Interface
        document.getElementById('showStats').checked = s.showStats || false;
        document.getElementById('showControls').checked = s.showControls || false;
        document.getElementById('autoStart').checked = s.autoStart || false;

        this.updateColorPicker();
    }
    
    updateColorPicker() {
        document.querySelectorAll('.color-chip').forEach(option => {
            option.classList.remove('active');
            if (option.dataset.color === document.getElementById('petColor').value) option.classList.add('active');
        });
    }
    
    setupEventListeners() {
        document.getElementById('applyBtn').addEventListener('click', () => this.applySettings());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveSettings());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetSettings());
        
        document.querySelectorAll('.color-chip').forEach(option => {
            option.addEventListener('click', (e) => {
                document.querySelectorAll('.color-chip').forEach(o => o.classList.remove('active'));
                e.target.classList.add('active');
                document.getElementById('petColor').value = e.target.dataset.color;
                this.updatePreview();
            });
        });

        document.getElementById('petColor').addEventListener('input', () => {
            this.updateColorPicker();
            this.updatePreview();
        });
        
        // --- FIX: List of ALL range inputs to update labels and preview ---
        const rangeInputs = [
            { id: 'petSize', label: 'sizeValue', suffix: 'px' },
            { id: 'bounceAmount', label: 'bounceValue', suffix: '' },
            { id: 'gravityAmount', label: 'gravityValue', suffix: '' },
            { id: 'colWidth', label: 'colWidthValue', suffix: '%', multiplier: 100 },
            { id: 'colHeight', label: 'colHeightValue', suffix: '%', multiplier: 100 },
            { id: 'colOffsetX', label: 'colOffsetXValue', suffix: '' },
            { id: 'colOffsetY', label: 'colOffsetYValue', suffix: '' },
            { id: 'groundHeight', label: 'groundHeightValue', suffix: 'px' },
            { id: 'statHunger', label: 'hungerValue', suffix: '%' },
            { id: 'statHappiness', label: 'happinessValue', suffix: '%' },
            { id: 'statEnergy', label: 'energyValue', suffix: '%' }
        ];

        rangeInputs.forEach(cfg => {
            const el = document.getElementById(cfg.id);
            if(el) {
                el.addEventListener('input', (e) => {
                    const val = e.target.value;
                    const displayVal = cfg.multiplier ? Math.round(val * cfg.multiplier) : val;
                    document.getElementById(cfg.label).textContent = displayVal + cfg.suffix;
                    this.updatePreview();
                });
            }
        });

        // Other inputs that affect preview
        ['petName', 'petImage', 'debugCollision', 'physicsEnabled', 'showStats', 'showControls'].forEach(id => {
            const el = document.getElementById(id);
            if(el) el.addEventListener('input', () => this.updatePreview());
        });
    }
    
    updatePreview() {
        const size = parseInt(document.getElementById('petSize').value) || 180;
        const color = document.getElementById('petColor').value;
        const image = document.getElementById('petImage').value;
        
        const previewImage = document.getElementById('previewImage');
        if(image) previewImage.src = image;
        
        // Match the base sprite dimensions from renderer.js
        const baseWidth = 180;
        const baseHeight = 180;
        const scale = size / baseWidth;
        const scaledWidth = baseWidth * scale;
        const scaledHeight = baseHeight * scale;

        // Simulate the window sizing logic from renderer.js
        const winWidth = Math.max(250, scaledWidth + 70);
        const winHeight = Math.max(280, scaledHeight + 100);

        const simWindow = document.getElementById('simWindow');
        simWindow.style.width = `${winWidth}px`;
        simWindow.style.height = `${winHeight}px`;

        previewImage.style.width = `${scaledWidth}px`;
        previewImage.style.height = `${scaledHeight}px`;
        
        // Color filtering
        const hue = this.hexToHue(color);
        previewImage.style.filter = `sepia(100%) hue-rotate(${hue}deg) saturate(1.5)`;
        
        // --- HITBOX LOGIC: MATCH RENDERER.JS EXACTLY ---
        const hitbox = document.getElementById('previewHitbox');
        const colW = parseFloat(document.getElementById('colWidth').value);
        const colH = parseFloat(document.getElementById('colHeight').value);
        const offX = parseFloat(document.getElementById('colOffsetX').value);
        const offY = parseFloat(document.getElementById('colOffsetY').value);

        // 1. Calculate hitbox dimensions
        const hbW = scaledWidth * colW;
        const hbH = scaledHeight * colH;
        
        hitbox.style.width = `${hbW}px`;
        hitbox.style.height = `${hbH}px`;

        // 2. Calculate position inside window (Centered horizontally, Bottom aligned)
        const spriteLeftInWindow = (winWidth - scaledWidth) / 2;
        const spriteTopInWindow = winHeight - scaledHeight;

        // Hitbox Center relative to Window Top-Left
        const hbCenterX = spriteLeftInWindow + (scaledWidth/2) + (offX * scaledWidth);
        const hbCenterY = spriteTopInWindow + (scaledHeight/2) + (offY * scaledHeight);

        const hbLeft = hbCenterX - (hbW / 2);
        const hbTop = hbCenterY - (hbH / 2);

        hitbox.style.left = `${hbLeft}px`;
        hitbox.style.top = `${hbTop}px`;
    }
    
    hexToHue(hex) {
        if (!hex.startsWith('#')) return 0;
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = (max === min) ? 0 : (max === r) ? (g - b) / (max - min) : (max === g) ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
        h = Math.round(h * 60);
        return h < 0 ? h + 360 : h;
    }
    
    collectSettings() {
        return {
            name: document.getElementById('petName').value,
            species: document.getElementById('petSpecies').value,
            image: document.getElementById('petImage').value,
            size: parseInt(document.getElementById('petSize').value),
            color: document.getElementById('petColor').value,
            physicsEnabled: document.getElementById('physicsEnabled').checked,
            bounce: parseFloat(document.getElementById('bounceAmount').value),
            gravity: parseFloat(document.getElementById('gravityAmount').value),
            autoInteract: parseInt(document.getElementById('autoInteract').value) || 0,
            debugCollision: document.getElementById('debugCollision').checked,
            collision: {
                width: parseFloat(document.getElementById('colWidth').value),
                height: parseFloat(document.getElementById('colHeight').value),
                offsetX: parseFloat(document.getElementById('colOffsetX').value),
                offsetY: parseFloat(document.getElementById('colOffsetY').value),
                groundHeight: parseInt(document.getElementById('groundHeight').value)
            },
            stats: {
                hunger: parseInt(document.getElementById('statHunger').value),
                happiness: parseInt(document.getElementById('statHappiness').value),
                energy: parseInt(document.getElementById('statEnergy').value)
            },
            showStats: document.getElementById('showStats').checked,
            showControls: document.getElementById('showControls').checked,
            autoStart: document.getElementById('autoStart').checked
        };
    }
    
    applySettings() {
        const settings = this.collectSettings();
        ipcRenderer.send('apply-pet-settings', settings);
        this.showToast();
    }
    
    saveSettings() {
        const settings = this.collectSettings();
        ipcRenderer.send('save-pet-settings', settings);
        this.showToast();
    }
    
    resetSettings() {
        if(confirm('Are you sure you want to reset all settings to default?')) {
            this.currentSettings = JSON.parse(JSON.stringify(this.defaultSettings));
            this.populateForm();
            this.updatePreview();
        }
    }
    
    showToast() {
        const t = document.getElementById('saveIndicator');
        t.classList.add('visible');
        setTimeout(() => t.classList.remove('visible'), 3000);
    }
}

window.addEventListener('DOMContentLoaded', () => { window.editor = new PetSettingsEditor(); });