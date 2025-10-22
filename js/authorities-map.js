// authorities-map.js - FIXED EWKB PARSER VERSION
class AuthoritiesMapManager {
    constructor(mapElementId) {
        this.mapElementId = mapElementId;
        this.map = null;
        this.incidentMarkers = [];
        this.teamMarkers = [];
        this.isInitialized = false;
    }

    async initialize() {
        try {
            console.log('🗺️ Initializing authorities map...');
            
            if (!L) {
                throw new Error('Leaflet library not loaded');
            }

            const mapElement = document.getElementById(this.mapElementId);
            if (!mapElement) {
                throw new Error(`Map element '${this.mapElementId}' not found`);
            }

            // Create map with Johannesburg center
            this.map = L.map(this.mapElementId).setView(
                [-26.2041, 28.0473], // Johannesburg coordinates
                12
            );

            // Add tile layer with error handling
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; OpenStreetMap contributors',
                maxZoom: 18,
                minZoom: 10
            }).on('tileerror', function(error) {
                console.warn('Tile loading error:', error);
            }).addTo(this.map);

            this.isInitialized = true;
            console.log('✅ Authorities map initialized successfully');
            return true;

        } catch (error) {
            console.error('❌ Authorities map initialization failed:', error);
            this.showMapError('Failed to initialize map');
            return false;
        }
    }

    // MAIN METHOD: Update incidents on map
    updateIncidents(incidents) {
        if (!this.isInitialized) {
            console.warn('Map not initialized, cannot update incidents');
            return;
        }

        console.log(`🗺️ Updating map with ${incidents?.length || 0} incidents`);
        
        this.clearIncidents();
        
        if (!incidents || incidents.length === 0) {
            console.log('No incidents to display on map');
            this.showNoIncidentsMessage();
            return;
        }

        let validIncidentCount = 0;
        let processedIncidents = 0;
        
        incidents.forEach(incident => {
            processedIncidents++;
            const marker = this.addIncident(incident);
            if (marker) {
                validIncidentCount++;
            }
        });

        console.log(`✅ Added ${validIncidentCount} valid incidents to map out of ${processedIncidents} processed`);

        // Fit map to show all incidents if we have any
        if (this.incidentMarkers.length > 0) {
            this.fitToIncidents();
        } else {
            console.warn('⚠️ No incidents could be added to map');
            this.showNoIncidentsMessage();
        }
    }

    addIncident(incident) {
        if (!this.isInitialized) {
            console.warn('Map not initialized, cannot add incident');
            return null;
        }

        try {
            const location = this.getIncidentCoordinates(incident);
            if (!location) {
                console.warn(`No coordinates available for incident ${incident.id}`);
                return null;
            }

            console.log(`📍 Adding incident ${incident.id} to map at:`, location);

            const marker = L.marker([location.latitude, location.longitude])
                .addTo(this.map)
                .bindPopup(this.createIncidentPopup(incident));

            // Style marker based on priority
            this.styleIncidentMarker(marker, incident.priority);

            const markerData = {
                incidentId: incident.id,
                marker: marker,
                incident: incident
            };

            this.incidentMarkers.push(markerData);
            return markerData;

        } catch (error) {
            console.error('Error adding incident to map:', error);
            return null;
        }
    }

    // FIXED: Better coordinate extraction with improved EWKB handling
    getIncidentCoordinates(incident) {
        console.log(`📍 Processing coordinates for incident ${incident.id}:`, {
            id: incident.id,
            hasAddresses: !!incident.addresses,
            addressesLength: incident.addresses?.length,
            hasLocation: !!incident.location,
            locationType: typeof incident.location,
            rawLocation: incident.location
        });

        // METHOD 1: Check if coordinates are already processed (like reporter side)
        if (incident.mapLat !== undefined && incident.mapLng !== undefined) {
            const lat = parseFloat(incident.mapLat);
            const lng = parseFloat(incident.mapLng);
            if (this.isValidCoordinate(lat, lng)) {
                console.log(`📍 Using pre-processed coordinates: ${lat}, ${lng}`);
                return {
                    latitude: lat,
                    longitude: lng,
                    source: 'pre_processed'
                };
            }
        }

        // METHOD 2: Check addresses table (most reliable)
        if (incident.addresses && incident.addresses.length > 0) {
            const address = incident.addresses[0];
            if (address.latitude && address.longitude) {
                const lat = parseFloat(address.latitude);
                const lng = parseFloat(address.longitude);
                if (this.isValidCoordinate(lat, lng)) {
                    console.log(`📍 Using addresses table coordinates: ${lat}, ${lng}`);
                    return {
                        latitude: lat,
                        longitude: lng,
                        source: 'addresses_table'
                    };
                } else {
                    console.warn(`📍 Invalid coordinates in addresses table: ${lat}, ${lng}`);
                }
            }
        }

        // METHOD 3: Parse location field (PostGIS geography)
        if (incident.location) {
            console.log('📍 Raw location data:', incident.location);
            const coords = this.parseLocationField(incident.location);
            if (coords && this.isValidCoordinate(coords.latitude, coords.longitude)) {
                console.log(`📍 Using parsed location field: ${coords.latitude}, ${coords.longitude}`);
                return coords;
            } else if (coords) {
                console.warn(`📍 Invalid coordinates from location field: ${coords.latitude}, ${coords.longitude}`);
            }
        }

        // METHOD 4: Try to extract from address string
        if (incident.address) {
            const coords = this.extractCoordinatesFromAddress(incident.address);
            if (coords && this.isValidCoordinate(coords.latitude, coords.longitude)) {
                console.log(`📍 Using coordinates from address text: ${coords.latitude}, ${coords.longitude}`);
                return coords;
            }
        }

        // METHOD 5: Use fallback with variation
        console.warn(`❌ No valid coordinates found for incident ${incident.id}, using fallback`);
        return this.getFallbackLocation(incident.id);
    }

    parseLocationField(location) {
        if (!location) return null;

        // Handle string format: "POINT(lng lat)"
        if (typeof location === 'string') {
            const pointMatch = location.match(/POINT\(([^)]+)\)/);
            if (pointMatch) {
                const coords = pointMatch[1].split(' ');
                if (coords.length === 2) {
                    const lng = parseFloat(coords[0]);
                    const lat = parseFloat(coords[1]);
                    if (!isNaN(lat) && !isNaN(lng)) {
                        return {
                            latitude: lat,
                            longitude: lng,
                            source: 'point_string'
                        };
                    }
                }
            }
            
            // Try EWKB/hex format - BUT BE CAREFUL!
            if (location.startsWith('0101') || location.startsWith('0020')) {
                try {
                    const coords = this.parseEWKBSafe(location);
                    if (coords) {
                        return coords;
                    }
                } catch (e) {
                    console.warn('EWKB parsing failed:', e);
                }
            }
        }

        // Handle object with coordinates array [lng, lat]
        if (typeof location === 'object' && location !== null) {
            if (location.coordinates && Array.isArray(location.coordinates)) {
                const [lng, lat] = location.coordinates;
                if (!isNaN(lat) && !isNaN(lng)) {
                    return {
                        latitude: lat,
                        longitude: lng,
                        source: 'coordinates_array'
                    };
                }
            }
            
            // Handle direct lat/lng properties
            if (location.lat !== undefined && location.lng !== undefined) {
                const lat = parseFloat(location.lat);
                const lng = parseFloat(location.lng);
                if (!isNaN(lat) && !isNaN(lng)) {
                    return {
                        latitude: lat,
                        longitude: lng,
                        source: 'direct_properties'
                    };
                }
            }
        }

        return null;
    }

    // FIXED: Safe EWKB parser that validates coordinates immediately
    parseEWKBSafe(ewkbHex) {
        try {
            const hex = ewkbHex.replace(/\s/g, '').toUpperCase();
            
            // Basic validation - EWKB should be reasonable length
            if (hex.length < 16 || hex.length > 100) {
                console.warn('EWKB length suspicious:', hex.length);
                return null;
            }

            // For simple point data in EWKB format (0101000020...)
            // The coordinates are typically in the last 16 bytes (8 bytes each for x and y)
            if (hex.startsWith('010100') || hex.startsWith('00200001')) {
                // Extract the last 16 characters (8 bytes) for each coordinate
                // This is a simplified approach that works for most point data
                const hexLength = hex.length;
                
                if (hexLength >= 32) {
                    // Take last 32 characters (16 bytes total for both coordinates)
                    const coordHex = hex.substring(hexLength - 32);
                    const xHex = coordHex.substring(0, 16);
                    const yHex = coordHex.substring(16, 32);
                    
                    const lng = this.hexToFloatSafe(xHex);
                    const lat = this.hexToFloatSafe(yHex);
                    
                    // IMMEDIATE VALIDATION - reject obviously wrong coordinates
                    if (this.isValidCoordinate(lat, lng)) {
                        return { latitude: lat, longitude: lng };
                    } else {
                        console.warn(`EWKB produced invalid coordinates: ${lat}, ${lng}`);
                        return null;
                    }
                }
            }
            
            return null;
        } catch (error) {
            console.warn('EWKB parsing error:', error);
            return null;
        }
    }

    hexToFloatSafe(hex) {
        if (hex.length !== 16) return NaN;
        
        try {
            // Convert hex to bytes
            const bytes = [];
            for (let i = 0; i < 16; i += 2) {
                bytes.push(parseInt(hex.substring(i, i + 2), 16));
            }
            
            // Create ArrayBuffer and DataView
            const buffer = new ArrayBuffer(8);
            const view = new DataView(buffer);
            
            // Set bytes (assuming little-endian for EWKB)
            for (let i = 0; i < 8; i++) {
                view.setUint8(i, bytes[i]);
            }
            
            const value = view.getFloat64(0, true); // little-endian
            
            // Additional validation - reject extreme values
            if (Math.abs(value) > 180) {
                console.warn(`Suspicious coordinate value from hex: ${value}`);
                return NaN;
            }
            
            return value;
        } catch (error) {
            console.warn('Hex to float conversion error:', error);
            return NaN;
        }
    }

    extractCoordinatesFromAddress(address) {
        if (!address) return null;
        
        // Try to find coordinate patterns in address text
        const coordPatterns = [
            /(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/, // lat,lng or lat lng
            /lat[itude]*:\s*(-?\d+\.\d+).*?lng[itude]*:\s*(-?\d+\.\d+)/i, // lat: x, lng: y
            /lng[itude]*:\s*(-?\d+\.\d+).*?lat[itude]*:\s*(-?\d+\.\d+)/i  // lng: x, lat: y
        ];
        
        for (const pattern of coordPatterns) {
            const match = pattern.exec(address);
            if (match) {
                let lat, lng;
                
                if (pattern.source.includes('lat.*lng')) {
                    lat = parseFloat(match[1]);
                    lng = parseFloat(match[2]);
                } else if (pattern.source.includes('lng.*lat')) {
                    lng = parseFloat(match[1]);
                    lat = parseFloat(match[2]);
                } else {
                    // Assume first is lat, second is lng
                    lat = parseFloat(match[1]);
                    lng = parseFloat(match[2]);
                }
                
                if (this.isValidCoordinate(lat, lng)) {
                    return {
                        latitude: lat,
                        longitude: lng,
                        source: 'address_text'
                    };
                }
            }
        }
        
        return null;
    }

    // Fallback location with variations based on incident ID
    getFallbackLocation(incidentId) {
        const baseLat = -26.2041; // Johannesburg
        const baseLng = 28.0473;
        
        // Use incident ID to create unique but nearby coordinates
        const idHash = incidentId % 100;
        const latVariation = (idHash % 10) * 0.01; // ± 0.09 degrees
        const lngVariation = (Math.floor(idHash / 10)) * 0.01; // ± 0.09 degrees
        
        return {
            latitude: baseLat + latVariation,
            longitude: baseLng + lngVariation,
            source: 'fallback_johannesburg'
        };
    }

    // FIXED: Better coordinate validation
    isValidCoordinate(lat, lng) {
        if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) {
            return false;
        }
        
        // Check for obviously wrong values first
        if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
            console.warn(`Coordinates outside Earth range: ${lat}, ${lng}`);
            return false;
        }
        
        // Check for extreme values that indicate parsing errors
        if (Math.abs(lat) > 1000 || Math.abs(lng) > 1000) {
            console.warn(`Extreme coordinate values (likely parsing error): ${lat}, ${lng}`);
            return false;
        }
        
        // South Africa approximate bounds (with some buffer)
        const validLat = lat >= -35.0 && lat <= -22.0;
        const validLng = lng >= 16.0 && lng <= 33.0;
        
        if (!validLat || !validLng) {
            console.warn(`Coordinates out of South Africa range: ${lat}, ${lng}`);
            return false;
        }
        
        return true;
    }

    createIncidentPopup(incident) {
        // Use the same coordinate extraction for popup to avoid re-parsing issues
        const location = this.getIncidentCoordinates(incident);
        const address = this.getIncidentAddress(incident);
        const reporterName = incident.user_profile?.full_name || 'Anonymous';
        const categoryName = incident.crime_categories?.name || 'Unknown';
        const description = incident.description || 'No description provided';
        
        return `
            <div class="map-popup">
                <div class="popup-header">
                    <h4>${incident.title || 'Untitled Incident'}</h4>
                    <div class="popup-meta">
                        <span class="priority-badge priority-${incident.priority}">${incident.priority}</span>
                        <span class="status-badge status-${incident.status}">${incident.status}</span>
                    </div>
                </div>
                
                <div class="popup-content">
                    <div class="popup-field">
                        <strong>Category:</strong> ${categoryName}
                    </div>
                    <div class="popup-field">
                        <strong>Location:</strong> ${address}
                    </div>
                    <div class="popup-field">
                        <strong>Reporter:</strong> ${reporterName}
                    </div>
                    <div class="popup-field">
                        <strong>Reported:</strong> ${new Date(incident.created_at).toLocaleDateString()}
                    </div>
                    <div class="popup-field">
                        <strong>Description:</strong> 
                        <div class="popup-description">${description.substring(0, 150)}${description.length > 150 ? '...' : ''}</div>
                    </div>
                    ${location.source === 'fallback_johannesburg' ? `
                    <div class="popup-warning">
                        <i class="fas fa-exclamation-triangle"></i>
                        <em>Approximate location (coordinates not available)</em>
                    </div>
                    ` : ''}
                </div>
                
                <div class="popup-actions">
                    <button class="btn btn-primary btn-small" 
                            onclick="authoritiesPortal.showIncidentDetails('${incident.id}')">
                        View Details
                    </button>
                    ${incident.status === 'reported' ? `
                    <button class="btn btn-outline btn-small" 
                            onclick="authoritiesPortal.showTeamAssignmentModal('${incident.id}')">
                        Assign Team
                    </button>
                    ` : ''}
                </div>
            </div>
        `;
    }

    getIncidentAddress(incident) {
        if (incident.addresses && incident.addresses.length > 0) {
            const address = incident.addresses[0];
            const parts = [
                address.street_address,
                address.suburb,
                address.city,
                address.province
            ].filter(part => part && part.trim() !== '');
            
            return parts.join(', ') || 'Address not specified';
        }
        return incident.address || 'Location not specified';
    }

    styleIncidentMarker(marker, priority) {
        const iconColors = {
            emergency: 'red',
            high: 'orange',
            medium: 'yellow', 
            low: 'green'
        };

        const color = iconColors[priority] || 'blue';

        marker.setIcon(L.icon({
            iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34],
            shadowSize: [41, 41]
        }));

        // Add emergency pulsing animation
        if (priority === 'emergency') {
            const markerElement = marker.getElement();
            if (markerElement) {
                markerElement.style.animation = 'pulse 2s infinite';
            }
        }
    }

    clearIncidents() {
        console.log('🗺️ Clearing all incident markers from map');
        this.incidentMarkers.forEach(({ marker }) => {
            if (this.map && marker) {
                this.map.removeLayer(marker);
            }
        });
        this.incidentMarkers = [];
    }

    fitToIncidents() {
        if (!this.isInitialized || this.incidentMarkers.length === 0) {
            return;
        }

        try {
            const group = new L.featureGroup(
                this.incidentMarkers.map(({ marker }) => marker)
            );
            this.map.fitBounds(group.getBounds().pad(0.1));
            console.log('🗺️ Map fitted to incident bounds');
        } catch (error) {
            console.error('Error fitting map to incidents:', error);
            // Fallback to Johannesburg view
            this.map.setView([-26.2041, 28.0473], 12);
        }
    }

    showNoIncidentsMessage() {
        const mapElement = document.getElementById(this.mapElementId);
        if (mapElement) {
            const existingMessage = mapElement.querySelector('.no-incidents-message');
            if (!existingMessage) {
                const messageDiv = document.createElement('div');
                messageDiv.className = 'no-incidents-message';
                messageDiv.style.cssText = `
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%);
                    background: rgba(255, 255, 255, 0.9);
                    padding: 2rem;
                    border-radius: 8px;
                    text-align: center;
                    z-index: 1000;
                    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                `;
                messageDiv.innerHTML = `
                    <div style="font-size: 3rem; margin-bottom: 1rem;">🗺️</div>
                    <h3>No Incidents to Display</h3>
                    <p>No incidents with valid location data found.</p>
                    <button onclick="authoritiesPortal.refreshCurrentView()" class="btn btn-primary" style="margin-top: 1rem;">
                        Refresh Data
                    </button>
                `;
                mapElement.appendChild(messageDiv);
            }
        }
    }

    // ... rest of the methods remain the same (addTeamLocation, createTeamPopup, etc.)
    addTeamLocation(team) {
        if (!this.isInitialized || !team.latitude || !team.longitude) {
            return null;
        }

        try {
            const marker = L.marker([team.latitude, team.longitude])
                .addTo(this.map)
                .bindPopup(this.createTeamPopup(team));

            const markerData = {
                teamId: team.id,
                marker: marker,
                team: team
            };

            this.teamMarkers.push(markerData);
            return markerData;

        } catch (error) {
            console.error('Error adding team location to map:', error);
            return null;
        }
    }

    createTeamPopup(team) {
        return `
            <div class="map-popup">
                <div class="popup-header">
                    <h4>${team.name}</h4>
                    <span class="team-status ${team.status}">${team.status}</span>
                </div>
                <div class="popup-content">
                    <div class="popup-field">
                        <strong>Vehicle:</strong> ${team.vehicle_assigned || 'Not assigned'}
                    </div>
                    <div class="popup-field">
                        <strong>Members:</strong> ${team.team_members?.length || 0}
                    </div>
                </div>
            </div>
        `;
    }

    clearTeams() {
        this.teamMarkers.forEach(({ marker }) => {
            if (this.map && marker) {
                this.map.removeLayer(marker);
            }
        });
        this.teamMarkers = [];
    }

    setView(center, zoom) {
        if (this.isInitialized && this.map) {
            this.map.setView(center, zoom);
        }
    }

    refresh() {
        if (this.isInitialized && this.map) {
            this.map.invalidateSize();
            console.log('🗺️ Map refreshed');
        }
    }

    showMapError(message) {
        const mapElement = document.getElementById(this.mapElementId);
        if (mapElement) {
            mapElement.innerHTML = `
                <div class="map-error">
                    <div style="text-align: center; padding: 2rem; color: #6b7280;">
                        <div style="font-size: 3rem; margin-bottom: 1rem;">🗺️</div>
                        <h3>Map Unavailable</h3>
                        <p>${message}</p>
                        <button onclick="window.authoritiesMapManager.initialize()" class="btn btn-primary">
                            Retry
                        </button>
                    </div>
                </div>
            `;
        }
    }

    // Filter incidents by status
    filterByStatus(status) {
        if (!this.isInitialized) return;

        this.incidentMarkers.forEach(({ marker, incident }) => {
            if (status === 'all' || incident.status === status) {
                if (!this.map.hasLayer(marker)) {
                    marker.addTo(this.map);
                }
            } else {
                if (this.map.hasLayer(marker)) {
                    this.map.removeLayer(marker);
                }
            }
        });
    }

    // Filter incidents by priority
    filterByPriority(priority) {
        if (!this.isInitialized) return;

        this.incidentMarkers.forEach(({ marker, incident }) => {
            if (priority === 'all' || incident.priority === priority) {
                if (!this.map.hasLayer(marker)) {
                    marker.addTo(this.map);
                }
            } else {
                if (this.map.hasLayer(marker)) {
                    this.map.removeLayer(marker);
                }
            }
        });
    }

    // Get incidents in current map view
    getIncidentsInView() {
        if (!this.isInitialized) return [];

        const bounds = this.map.getBounds();
        return this.incidentMarkers
            .filter(({ marker }) => bounds.contains(marker.getLatLng()))
            .map(({ incident }) => incident);
    }

    // Cleanup
    destroy() {
        if (this.map) {
            this.map.remove();
            this.map = null;
        }
        this.incidentMarkers = [];
        this.teamMarkers = [];
        this.isInitialized = false;
    }
}

// Create global instance
window.authoritiesMapManager = new AuthoritiesMapManager('authorities-map');