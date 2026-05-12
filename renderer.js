const { ipcRenderer } = require('electron');

class EnhancedScreenPet {
    constructor() {
        this.baseSpriteWidth = 180;
        this.baseSpriteHeight = 180;
        this.currentScale = 1.0;
        this.scaledWidth = this.baseSpriteWidth;
        this.scaledHeight = this.baseSpriteHeight;
        
        this.collision = { width: 0.6, height: 0.8, offsetX: 0, offsetY: 0.1, groundHeight: 0 };
        this.windowWidth = 250;
        this.windowHeight = 280;
        
        this.x = window.screen.width - this.windowWidth;
        this.y = window.screen.height - this.windowHeight;
        
        this.velocity = { x: 0, y: 0 };
        this.acceleration = { x: 0, y: 0 };
        
        // --- REALISTIC STATS ENGINE ---
        this.stats = { 
            hunger: 100, 
            happiness: 100, 
            energy: 100,
            health: 100,
            cleanliness: 100
        };
        
        this.state = 'idle';
        this.isDragging = false;
        this.dragOffset = { x: 0, y: 0 };
        this.isOnGround = false;
        this.lastInteraction = Date.now();
        this.physicsEnabled = true;
        this.debugMode = false;
        
        this.bounce = 0.8;
        this.friction = 0.95;
        this.gravity = 0.5;
        
        this.name = 'Minizai';
        this.petColor = '#ffffff';
        this.autoInteractInterval = 30;
        this.autoInteractTimer = null;
        
        this.mood = 'content';
        this.isThoughtVisible = false;
        this.uiVisible = { stats: false, controls: false };
        
        this.thoughts = [
            "Hello! 👋", "Hungry... 🍕", "Play? 🎮", "Zzz... 💤", 
            "Purr... 🐾", "Tickles! 😂", "Hmm? 👀", "Love u! ❤️"
        ];

        this.selfAwareThoughts = [
            "I can see you through the screen! 👁️",
            "Is that a new wallpaper? Stylish! ✨",
            "Your cursor is moving so fast today! 🏎️",
            "Are we working on something cool? 💻",
            "Don't forget to blink! 👁️",
            "I love being your desktop companion! 🐾",
            "Did you know I'm made of code? 🤖",
            "I'm keeping an eye on your desktop for you! 🛡️"
        ];
        
        this.init();
        this.startGameLoop();
    }
    
    init() {
        this.petElement = document.getElementById('pet');
        this.petImage = document.getElementById('petImage');
        this.bubble = document.getElementById('bubble');
        this.statsPanel = document.querySelector('.stats');
        this.controlsPanel = document.querySelector('.controls');
        
        this.debugBox = document.createElement('div');
        this.debugBox.className = 'hitbox-debug';
        this.petElement.appendChild(this.debugBox);
        
        this.setupEventListeners();
        this.updateStatsDisplay();
        this.createMoodIndicator();
        this.updateUIVisibility();
        
        ipcRenderer.send('request-pet-settings');
        ipcRenderer.once('send-pet-settings', (_, s) => {
            if (s && s.savedPosition) {
                this.x = s.savedPosition.x;
                this.y = s.savedPosition.y;
                this.updatePosition();
            }
            this.applySettings(s);
        });
    }
    
    applySettings(settings) {
        if (!settings) return;
        if (settings.name) this.name = settings.name;
        if (settings.image) this.petImage.src = settings.image;
        if (settings.color) {
            this.petColor = settings.color;
            this.applyColorTint(this.petColor);
        }
        if (settings.size) {
            const newSize = parseInt(settings.size) || 180;
            this.currentScale = newSize / this.baseSpriteWidth;
            this.scaledWidth = this.baseSpriteWidth * this.currentScale;
            this.scaledHeight = this.baseSpriteHeight * this.currentScale;
            this.petElement.style.transform = `scale(${this.currentScale})`;
            this.petElement.style.transformOrigin = 'center bottom';
            this.windowWidth = Math.max(250, this.scaledWidth + 70);
            this.windowHeight = Math.max(280, this.scaledHeight + 100);
        }
        if (settings.physicsEnabled !== undefined) this.physicsEnabled = settings.physicsEnabled;
        if (settings.bounce !== undefined) this.bounce = settings.bounce;
        if (settings.gravity !== undefined) this.gravity = settings.gravity;
        if (settings.autoInteract !== undefined) {
            this.autoInteractInterval = settings.autoInteract;
            this.setupAutoInteraction();
        }
        if (settings.collision) this.collision = { ...this.collision, ...settings.collision };
        if (settings.debugCollision !== undefined) this.debugMode = settings.debugCollision;
        this.updateDebugVisuals();
        if (settings.stats) {
            this.stats = { ...this.stats, ...settings.stats };
            this.updateStatsDisplay();
        }
        
        // UI Interface - Force false if undefined to respect "hide by default"
        this.uiVisible.stats = settings.showStats === true;
        this.uiVisible.controls = settings.showControls === true;
        this.updateUIVisibility();
    }
    
    updateDebugVisuals() {
        if (this.debugMode) {
            this.petElement.classList.add('debug-active');
            this.debugBox.style.width = `${this.collision.width * 100}%`;
            this.debugBox.style.height = `${this.collision.height * 100}%`;
            const leftPos = 50 + (this.collision.offsetX * 100); 
            const topPos = 50 + (this.collision.offsetY * 100); 
            this.debugBox.style.left = `${leftPos}%`;
            this.debugBox.style.top = `${topPos}%`;
            this.debugBox.style.transform = 'translate(-50%, -50%)';
        } else {
            this.petElement.classList.remove('debug-active');
        }
    }
    
    applyColorTint(hexColor) {
        const hue = this.hexToHue(hexColor);
        this.petImage.style.filter = `sepia(100%) hue-rotate(${hue}deg) saturate(1.5) drop-shadow(0 10px 15px rgba(0,0,0,0.15))`;
    }
    
    hexToHue(hex) {
        if (!hex || !hex.startsWith('#')) return 0;
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h = (max === min) ? 0 : (max === r) ? (g - b) / (max - min) : (max === g) ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
        h = Math.round(h * 60);
        return h < 0 ? h + 360 : h;
    }
    
    setupAutoInteraction() {
        if (this.autoInteractTimer) clearInterval(this.autoInteractTimer);
        if (this.autoInteractInterval > 0) {
            this.autoInteractTimer = setInterval(() => {
                if (Math.random() > 0.7) this.randomAutoInteraction();
            }, this.autoInteractInterval * 1000);
        }
    }
    
    randomAutoInteraction() {
        if (this.stats.energy < 15) return; // Too tired
        const actions = ['jump', 'showThought', 'moveRandom', 'selfAwareAction'];
        const action = actions[Math.floor(Math.random() * actions.length)];
        
        switch(action) {
            case 'jump': if (this.isOnGround) this.jump(); break;
            case 'showThought':
                const thought = this.thoughts[Math.floor(Math.random() * this.thoughts.length)];
                this.showThought(thought);
                break;
            case 'selfAwareAction':
                this.checkSelfAwareness(true);
                break;
            case 'moveRandom':
                this.velocity.x = (Math.random() - 0.5) * 10;
                break;
        }
    }

    setupEventListeners() {
        this.petElement.addEventListener('mousedown', (e) => {
            this.isDragging = true;
            this.velocity = { x: 0, y: 0 };
            this.dragOffset = { x: e.clientX, y: e.clientY };
            this.setState('grabbed');
        });

        document.addEventListener('mousemove', (e) => {
            if (!this.isDragging) return;
            this.x = e.screenX - this.dragOffset.x;
            this.y = e.screenY - this.dragOffset.y;
            this.updatePosition();
        });

        document.addEventListener('mouseup', (e) => {
            if (this.isDragging) {
                this.isDragging = false;
                if (this.physicsEnabled) {
                    this.velocity = { x: (e.movementX || 0) * 2, y: (e.movementY || 0) * 2 };
                    this.setState('thrown');
                } else {
                    this.setState('idle');
                }
                this.interact();
                this.savePosition();
            }
        });

        this.petElement.addEventListener('click', () => !this.isDragging && this.pet());
        this.petElement.addEventListener('dblclick', () => this.feed());
        this.petElement.addEventListener('contextmenu', (e) => { e.preventDefault(); this.play(); });

        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            const ctrl = e.ctrlKey || e.metaKey;
            const shift = e.shiftKey;

            if (key === ' ' && !ctrl) this.jump();
            else if (key === 'f' && !ctrl) this.feed();
            else if (key === 'p' && !ctrl) this.play();
            else if (key === 'k' && ctrl && shift) this.toggleStats();
            else if (key === 'l' && ctrl && shift) this.toggleControls();
            else if (key === 'd' && ctrl && shift) this.openSettings();
            else if (key === 'q' && ctrl && shift) ipcRenderer.send('quit-app');
        });

        ipcRenderer.on('toggle-ui', (_, type) => {
            if (type === 'stats') this.toggleStats();
            if (type === 'controls') this.toggleControls();
        });

        ipcRenderer.on('pet-command', (_, c) => { if(c==='feed')this.feed(); if(c==='play')this.play(); if(c==='bathe')this.bathe(); });
        ipcRenderer.on('toggle-physics', (_, e) => this.physicsEnabled = e);
        ipcRenderer.on('update-pet-settings', (_, s) => this.applySettings(s));
    }

    toggleStats() {
        this.uiVisible.stats = !this.uiVisible.stats;
        this.updateUIVisibility();
    }

    toggleControls() {
        this.uiVisible.controls = !this.uiVisible.controls;
        this.updateUIVisibility();
    }

    updateUIVisibility() {
        if (this.statsPanel) {
            this.uiVisible.stats ? this.statsPanel.classList.add('visible') : this.statsPanel.classList.remove('visible');
        }
        if (this.controlsPanel) {
            this.uiVisible.controls ? this.controlsPanel.classList.add('visible') : this.controlsPanel.classList.remove('visible');
        }
    }

    createMoodIndicator() {
        this.moodElement = document.createElement('div');
        this.moodElement.className = 'mood-indicator';
        this.petElement.appendChild(this.moodElement);
        this.updateMoodIndicator();
    }

    updateMoodIndicator() {
        if(this.moodElement) {
            if (this.isThoughtVisible) {
                this.moodElement.style.opacity = '0';
            } else {
                this.moodElement.textContent = this.getExpression();
                this.moodElement.style.opacity = '1';
            }
        }
    }
    
    getExpression() {
        if (this.stats.health < 30) return '🤕';
        const map = { 'idle': '', 'happy': '💖', 'sad': '🌧️', 'hungry': '🍽️', 'sleepy': '💤', 'playing': '✨' };
        return map[this.mood] || map[this.state] || '';
    }

    startGameLoop() {
        setInterval(() => {
            this.updateStats();
            this.updateMood();
            this.checkState();
            this.randomAction();
            this.checkSelfAwareness();
        }, 1000);

        setInterval(() => {
            if (this.physicsEnabled && !this.isDragging) {
                this.applyPhysics();
            }
            this.updatePosition();
        }, 1000 / 60);

        setInterval(() => {
            this.savePosition();
            ipcRenderer.send('update-playtime', 60);
        }, 60000);
    }

    applyPhysics() {
        if (!this.isOnGround) this.acceleration.y += this.gravity;
        
        // Slower movement if tired
        const energyPenalty = this.stats.energy < 20 ? 0.5 : 1.0;
        this.velocity.x += this.acceleration.x * energyPenalty;
        this.velocity.y += this.acceleration.y * energyPenalty;
        
        this.velocity.x *= this.friction;
        this.velocity.y *= this.friction;
        let nextWindowX = this.x + this.velocity.x;
        let nextWindowY = this.y + this.velocity.y;
        const spriteLeftInWindow = (this.windowWidth - this.scaledWidth) / 2;
        const spriteTopInWindow = this.windowHeight - this.scaledHeight;
        const hbW = this.scaledWidth * this.collision.width;
        const hbH = this.scaledHeight * this.collision.height;
        const hbCenterX = spriteLeftInWindow + (this.scaledWidth/2) + (this.collision.offsetX * this.scaledWidth);
        const hbCenterY = spriteTopInWindow + (this.scaledHeight/2) + (this.collision.offsetY * this.scaledHeight);
        const hbLeftInWindow = hbCenterX - (hbW / 2);
        const hbTopInWindow = hbCenterY - (hbH / 2);
        const screenW = window.screen.width;
        const screenH = window.screen.height;
        if (nextWindowX + hbLeftInWindow < 0) {
            nextWindowX = -hbLeftInWindow;
            this.velocity.x *= -this.bounce;
        } else if (nextWindowX + hbLeftInWindow + hbW > screenW) {
            nextWindowX = screenW - hbLeftInWindow - hbW;
            this.velocity.x *= -this.bounce;
        }
        const groundHeight = this.collision.groundHeight || 0;
        if (nextWindowY + hbTopInWindow < 0) {
            nextWindowY = -hbTopInWindow;
            this.velocity.y *= -this.bounce;
        } else if (nextWindowY + hbTopInWindow + hbH > screenH - groundHeight) {
            nextWindowY = (screenH - groundHeight) - hbTopInWindow - hbH;
            this.velocity.y *= -this.bounce;
            this.isOnGround = true;
            if (Math.abs(this.velocity.y) < 1) this.velocity.y = 0;
        } else {
            this.isOnGround = false;
        }
        this.x = nextWindowX;
        this.y = nextWindowY;
        this.acceleration = { x: 0, y: 0 };
    }

    // --- REALISTIC STATS LOGIC ---
    updateStats() {
        const speed = Math.abs(this.velocity.x) + Math.abs(this.velocity.y);
        
        // 1. Hunger Decay (increases with activity)
        const hungerBaseDecay = 0.05;
        const hungerActivityDecay = speed * 0.01;
        this.stats.hunger = Math.max(0, this.stats.hunger - (hungerBaseDecay + hungerActivityDecay));
        
        // 2. Energy Decay
        const energyBaseDecay = 0.04;
        this.stats.energy = Math.max(0, this.stats.energy - energyBaseDecay);
        
        // 3. Cleanliness Decay
        this.stats.cleanliness = Math.max(0, this.stats.cleanliness - 0.02);
        
        // 4. Happiness Logic
        const happinessDecay = 0.03;
        // Loneliness increases if no interaction
        const timeSinceInteraction = (Date.now() - this.lastInteraction) / 1000 / 60;
        const lonelinessPenalty = timeSinceInteraction > 5 ? 0.05 : 0;
        this.stats.happiness = Math.max(0, this.stats.happiness - (happinessDecay + lonelinessPenalty));
        
        // 5. Health Logic (The Core)
        let healthChange = 0;
        // Penalties
        if (this.stats.hunger < 10) healthChange -= 0.1;
        if (this.stats.energy < 5) healthChange -= 0.05;
        if (this.stats.cleanliness < 20) healthChange -= 0.05;
        // Recovery
        if (this.stats.hunger > 70 && this.stats.energy > 70 && this.stats.cleanliness > 70) {
            healthChange += 0.05;
        }
        this.stats.health = Math.min(100, Math.max(0, this.stats.health + healthChange));
        
        this.updateStatsDisplay();
    }

    updateMood() {
        const now = Date.now();
        const timeSinceInteraction = (now - this.lastInteraction) / 1000 / 60;
        
        if (this.stats.health < 40) this.mood = 'sad'; // Actually sick
        else if (timeSinceInteraction > 15) this.mood = 'sad';
        else if (this.stats.hunger < 30) this.mood = 'hungry';
        else if (this.stats.energy < 20) this.mood = 'sleepy';
        else if (this.stats.happiness > 70) this.mood = 'happy';
        else this.mood = 'content';
        
        this.updateMoodIndicator();
    }

    updateStatsDisplay() {
        const stats = ['hunger', 'happiness', 'energy', 'cleanliness', 'health'];
        stats.forEach(s => {
            const el = document.getElementById(s);
            if(el) el.style.width = `${this.stats[s]}%`;
        });
    }

    checkState() {
        if (this.isDragging) return;
        if (this.stats.health < 20) this.setState('sad'); // Visualizing sickness
        else if (this.stats.hunger < 20) this.setState('hungry');
        else if (this.stats.energy < 15) this.setState('sleepy');
        else if (this.state !== 'playing' && this.state !== 'happy') this.setState('idle');
    }

    setState(state) {
        if (this.state === state) return;
        this.state = state;
        this.updateAppearance();
    }

    updateAppearance() {
        const images = {
            'idle': 'assets/dazai/idle.png',
            'hungry': 'assets/dazai/hungry.png',
            'sad': 'assets/dazai/sad.png',
            'sleepy': 'assets/dazai/sleepy.png',
            'happy': 'assets/dazai/happy.png',
            'grabbed': 'assets/dazai/grabbed.png',
            'thrown': 'assets/dazai/thrown.png',
            'playing': 'assets/dazai/playing.png'
        };
        this.petImage.src = images[this.state] || images['idle'];
        this.applyColorTint(this.petColor);
    }

    randomAction() {
        if (this.stats.energy < 20) return;
        if (Math.random() > 0.99) {
            const thought = this.thoughts[Math.floor(Math.random() * this.thoughts.length)];
            this.showThought(thought);
        }
    }

    checkSelfAwareness(force = false) {
        if (this.isThoughtVisible && !force) return;
        if (!force && Math.random() < 0.995) return;
        const now = new Date();
        const hour = now.getHours();
        if (hour >= 0 && hour < 5) this.showThought("Still awake? It's late! 🌙");
        else if (hour >= 5 && hour < 9) this.showThought("Good morning! Ready for work? ☕");
        else if (hour >= 12 && hour < 13) this.showThought("Lunch time! Don't forget to eat. 🍱");
        else if (hour >= 22) this.showThought("Getting sleepy... Good night? 😴");
        const timeSinceInteraction = (Date.now() - this.lastInteraction) / 1000;
        if (timeSinceInteraction > 600) { 
            this.showThought("Are you still there? I'm lonely... 🥺");
            this.lastInteraction = Date.now();
        }
        if (Math.random() > 0.7) {
            const awareThought = this.selfAwareThoughts[Math.floor(Math.random() * this.selfAwareThoughts.length)];
            this.showThought(awareThought);
        }
    }

    showThought(text) {
        if (this.isDragging) return;
        this.isThoughtVisible = true;
        this.updateMoodIndicator();
        this.bubble.textContent = text;
        this.bubble.classList.add('visible');
        setTimeout(() => {
            this.bubble.classList.remove('visible');
            this.isThoughtVisible = false;
            this.updateMoodIndicator();
        }, 4000);
    }

    pet() {
        this.lastInteraction = Date.now();
        this.stats.happiness = Math.min(100, this.stats.happiness + 10);
        this.showThought("Purrr... 🐾");
        this.setState('happy');
        setTimeout(() => this.setState('idle'), 2000);
        ipcRenderer.send('pet-interaction');
    }

    feed() {
        this.stats.hunger = Math.min(100, this.stats.hunger + 25);
        this.showThought("Yummy! 🥔");
        this.setState('happy');
        setTimeout(() => this.setState('idle'), 2000);
    }

    play() {
        if (this.stats.energy < 20) {
            this.showThought("Too tired to play... 💤");
            return;
        }
        this.stats.happiness = Math.min(100, this.stats.happiness + 15);
        this.stats.energy = Math.max(0, this.stats.energy - 20);
        this.showThought("Whee! 🎮");
        this.setState('playing');
        this.velocity.y = -15;
        this.velocity.x = (Math.random() - 0.5) * 20;
        setTimeout(() => this.setState('idle'), 2000);
    }
    
    bathe() {
        this.stats.cleanliness = 100;
        this.showThought("Splash! 💦");
        this.setState('idle');
    }
    
    jump() {
        if (this.isOnGround) {
            if (this.stats.energy < 10) return;
            this.velocity.y = -15;
            this.stats.energy -= 2;
            this.showThought("Whee! 🤸");
        }
    }
    
    openSettings() {
        ipcRenderer.send('open-settings');
    }

    interact() {
        this.lastInteraction = Date.now();
        this.stats.happiness = Math.min(100, this.stats.happiness + 5);
    }

    updatePosition() { 
        ipcRenderer.send('update-position', { 
            x: this.x, y: this.y,
            windowWidth: this.windowWidth,
            windowHeight: this.windowHeight
        }); 
    }

    savePosition() {
        // Position is automatically saved by main.js via 'moved' event
        // or by explicitly sending it back if needed.
    }
}

window.addEventListener('DOMContentLoaded', () => { window.pet = new EnhancedScreenPet(); });