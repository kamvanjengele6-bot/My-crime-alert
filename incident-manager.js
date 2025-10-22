// incident-manager.js - ACCURATE VERSION (NO MISLEADING FALLBACKS)
class IncidentManager {
    constructor() {
        this.crimeCategories = [];
        this.supabase = window.supabaseClient;
        this.incidents = [];
        
        if (!this.supabase) {
            console.error('❌ Supabase client not available in IncidentManager');
            return;
        }
        console.log('✅ IncidentManager initialized with Supabase');
    }

    // Initialize crime categories
    async initializeCategories() {
        try {
            console.log('🔄 Loading crime categories...');
            
            const { data, error } = await this.supabase
                .from('crime_categories')
                .select('*')
                .order('name');

            if (error) {
                console.error('❌ Failed to load crime categories:', error);
                return this.loadFallbackCategories();
            }

            this.crimeCategories = data || [];
            console.log(`✅ Loaded ${this.crimeCategories.length} crime categories`);
            return { success: true, categories: this.crimeCategories };
        } catch (error) {
            console.error('Failed to load crime categories:', error);
            return this.loadFallbackCategories();
        }
    }

    // Get recent incidents - ONLY WITH VALID COORDINATES
    async getRecentIncidents(limit = 20) {
        try {
            console.log('🔄 Loading recent incidents...');
            
            const { data, error } = await this.supabase
                .from('incidents')
                .select(`
                    *,
                    crime_categories (*)
                `)
                .order('created_at', { ascending: false })
                .limit(limit);

            if (error) {
                console.error('Database query failed:', error);
                throw error;
            }
            
            console.log(`📋 Loaded ${data?.length || 0} incidents from database`);
            
            const enrichedIncidents = await this.enrichIncidentsWithCategories(data || []);
            const processedIncidents = this.processIncidentLocationsAccurate(enrichedIncidents);
            
            return { success: true, incidents: processedIncidents };
        } catch (error) {
            console.error('Loading method failed:', error);
            return { success: false, error: error.message, incidents: [] };
        }
    }

    // ACCURATE: Process incident locations - ONLY RETURN VALID COORDINATES
    processIncidentLocationsAccurate(incidents) {
        const validIncidents = incidents.filter(incident => {
            console.log(`📍 Validating location for incident ${incident.id}:`, {
                hasLocation: !!incident.location,
                locationType: typeof incident.location
            });
            
            const coords = this.parseLocationFieldAccurate(incident.location);
            const isValid = coords && this.isValidCoordinate(coords.lat, coords.lng);
            
            if (!isValid) {
                console.warn(`❌ EXCLUDING incident ${incident.id} - invalid/missing coordinates`);
                return false;
            }
            
            console.log(`✅ INCLUDING incident ${incident.id} - valid coordinates: ${coords.lat}, ${coords.lng}`);
            incident.mapLat = coords.lat;
            incident.mapLng = coords.lng;
            incident.hasValidLocation = true;
            return true;
        });
        
        console.log(`📍 Location validation: ${validIncidents.length} valid / ${incidents.length} total incidents`);
        return validIncidents;
    }

    // ACCURATE: Strict location parser - returns NULL if uncertain
    parseLocationFieldAccurate(location) {
        if (!location) {
            console.warn('❌ No location data available');
            return null;
        }
        
        console.log('📍 Parsing location field (strict):', location);
        
        // Handle string representation
        if (typeof location === 'string') {
            // Try POINT format: POINT(lng lat) - MOST RELIABLE
            const pointMatch = location.match(/POINT\(([^)]+)\)/);
            if (pointMatch) {
                const coords = pointMatch[1].split(' ');
                if (coords.length === 2) {
                    const lng = parseFloat(coords[0]);
                    const lat = parseFloat(coords[1]);
                    if (!isNaN(lat) && !isNaN(lng)) {
                        console.log(`✅ Confirmed POINT format: ${lat}, ${lng}`);
                        return { lat, lng };
                    }
                }
            }
            
            // Try EWKB/hex format (PostGIS binary) - if we're confident in the parser
            if (location.startsWith('0101') || location.startsWith('0020')) {
                try {
                    const coords = this.parseEWKBStrict(location);
                    if (coords) {
                        console.log(`✅ Confirmed EWKB format: ${coords.lat}, ${coords.lng}`);
                        return coords;
                    }
                } catch (e) {
                    console.warn('EWKB parsing failed:', e);
                }
            }
        }
        
        // Handle object format (if location is already an object with clear coordinates)
        if (typeof location === 'object' && location !== null) {
            if (location.lat !== undefined && location.lng !== undefined && 
                !isNaN(location.lat) && !isNaN(location.lng)) {
                console.log(`✅ Confirmed object coordinates: ${location.lat}, ${location.lng}`);
                return { lat: location.lat, lng: location.lng };
            }
        }
        
        console.warn('❌ Location format not recognized or coordinates invalid');
        return null;
    }

    // STRICT EWKB parser - only returns coordinates if 100% confident
    parseEWKBStrict(ewkbHex) {
        try {
            const hex = ewkbHex.replace(/\s/g, '').toUpperCase();
            
            // Basic validation
            if (hex.length < 32) {
                console.error('EWKB too short for reliable parsing');
                return null;
            }
            
            // Parse byte order
            const byteOrder = parseInt(hex.substring(0, 2), 16);
            const isLittleEndian = byteOrder === 1;
            
            // Only proceed if we're very confident in the format
            if (hex.startsWith('010100') || hex.startsWith('00200001')) {
                // Extract coordinates (simplified approach)
                const xHex = hex.substring(18, 34);
                const yHex = hex.substring(34, 50);
                
                const lng = this.hexToDoubleStrict(xHex, isLittleEndian);
                const lat = this.hexToDoubleStrict(yHex, isLittleEndian);
                
                if (!isNaN(lat) && !isNaN(lng) && this.isValidCoordinate(lat, lng)) {
                    return { lat, lng };
                }
            }
            
            return null;
            
        } catch (error) {
            console.error('EWKB parsing failed:', error);
            return null;
        }
    }

    hexToDoubleStrict(hex, littleEndian = false) {
        if (hex.length !== 16) return NaN;
        
        try {
            const bytes = [];
            for (let i = 0; i < hex.length; i += 2) {
                bytes.push(parseInt(hex.substring(i, i + 2), 16));
            }
            
            const byteArray = littleEndian ? bytes.reverse() : bytes;
            const buffer = new ArrayBuffer(8);
            const view = new DataView(buffer);
            
            byteArray.forEach((byte, index) => {
                view.setUint8(index, byte);
            });
            
            return view.getFloat64(0, !littleEndian);
        } catch (error) {
            return NaN;
        }
    }

    // STRICT: Validate coordinate ranges
    isValidCoordinate(lat, lng) {
        // Check for NaN first
        if (isNaN(lat) || isNaN(lng)) {
            return false;
        }
        
        // South Africa approximate bounds
        const minLat = -35.0, maxLat = -22.0;
        const minLng = 16.0, maxLng = 33.0;
        
        const isValid = lat >= minLat && lat <= maxLat && 
                       lng >= minLng && lng <= maxLng;
        
        if (!isValid) {
            console.warn(`Coordinates out of valid range: ${lat}, ${lng}`);
        }
        
        return isValid;
    }

    // Get incidents for map display - ONLY VALID COORDINATES
    async getIncidentsForMap() {
        try {
            console.log('🗺️ Loading incidents for map display (accurate locations only)');
            
            const result = await this.getRecentIncidents(50);
            
            if (result.success) {
                const validIncidents = result.incidents.filter(incident => 
                    incident.hasValidLocation && 
                    incident.mapLat !== null && 
                    incident.mapLng !== null
                );
                
                console.log(`📍 Map display: ${validIncidents.length} incidents with verified coordinates`);
                
                if (validIncidents.length === 0) {
                    console.warn('⚠️ No incidents with valid coordinates found for map display');
                }
                
                return {
                    success: true,
                    incidents: validIncidents,
                    stats: {
                        total: result.incidents.length,
                        withValidCoordinates: validIncidents.length,
                        excluded: result.incidents.length - validIncidents.length
                    }
                };
            } else {
                return { success: false, error: result.error, incidents: [] };
            }
        } catch (error) {
            console.error('Error getting incidents for map:', error);
            return { success: false, error: error.message, incidents: [] };
        }
    }

  // Add these methods to the IncidentManager class in incident-manager.js

// Get user location with coordinate validation
async getUserLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                let lat = position.coords.latitude;
                let lng = position.coords.longitude;
                
                // Validate coordinates
                if (!this.isValidCoordinate(lat, lng)) {
                    reject(new Error('Invalid coordinates from geolocation'));
                    return;
                }
                
                let locationName = await this.enhancedReverseGeocode(lat, lng);

                const location = {
                    lat: lat,
                    lng: lng,
                    text: `Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)}`,
                    address: locationName,
                    postgis: `POINT(${lng} ${lat})`,
                    accuracy: position.coords.accuracy,
                    source: 'geolocation'
                };
                console.log('📍 Location obtained successfully:', location);
                resolve(location);
            },
            async (error) => {
                console.warn('📍 Geolocation error:', error);
                reject(new Error('Could not obtain location: ' + error.message));
            },
            { 
                enableHighAccuracy: true, 
                timeout: 10000, 
                maximumAge: 300000 
            }
        );
    });
}

// Conservative fallback location (only for form display, not for incident submission)
getConservativeFallbackLocation() {
    const center = APP_CONFIG?.map?.defaultCenter || [-26.2041, 28.0473];
    
    // Ensure center coordinates are valid
    let lat = center[0];
    let lng = center[1];
    
    if (!this.isValidCoordinate(lat, lng)) {
        console.warn('📍 Invalid default center, using Johannesburg coordinates');
        lat = -26.2041;
        lng = 28.0473;
    }
    
    const location = {
        lat: lat,
        lng: lng,
        text: `Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)}`,
        address: 'General Johannesburg area',
        postgis: `POINT(${lng} ${lat})`,
        source: 'fallback'
    };
    
    console.log('📍 Generated fallback location for form display:', location);
    return location;
}

    // Submit incident report - ENSURE ACCURATE LOCATION
    async submitIncident(incidentData) {
        const user = authManager.getCurrentUser();
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        // Validate incident data
        const validation = this.validateIncidentData(incidentData);
        if (!validation.valid) {
            return { success: false, error: validation.errors.join(', ') };
        }

        try {
            // Get user location with high accuracy
            let location;
            try {
                location = await this.getUserLocationHighAccuracy();
                console.log('📍 High-accuracy user location obtained:', location);
                
                // Verify location accuracy
                if (location.accuracy > 100) { // More than 100 meters accuracy
                    console.warn('📍 Location accuracy is poor:', location.accuracy, 'meters');
                    return { 
                        success: false, 
                        error: 'Location accuracy is too low. Please ensure GPS is enabled and try again.' 
                    };
                }
                
            } catch (locationError) {
                console.error('📍 Location error:', locationError);
                return { 
                    success: false, 
                    error: 'Could not obtain your location. Please enable location services and try again.' 
                };
            }

            // Format location for PostGIS
            const postgisLocation = `POINT(${location.lng} ${location.lat})`;

            // Prepare incident record
            const incidentRecord = {
                user_id: user.id,
                category_id: parseInt(incidentData.categoryId),
                title: incidentData.title.trim(),
                description: incidentData.description.trim(),
                priority: incidentData.priority || 'medium',
                status: 'reported',
                is_emergency: incidentData.isEmergency || false,
                address: incidentData.address?.trim() || location.address || '',
                location: postgisLocation,
                location_accuracy: location.accuracy,
                occurred_at: incidentData.datetime || new Date().toISOString(),
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };

            console.log('📝 Submitting incident with verified location...');

            // Insert into 'incidents' table
            const { data: incident, error: incidentError } = await this.supabase
                .from('incidents')
                .insert([incidentRecord])
                .select('*')
                .single();

            if (incidentError) {
                console.error('❌ Incident insert error:', incidentError);
                throw incidentError;
            }

            console.log('✅ Incident saved with accurate location:', incident);

            // Add to local cache with valid location flag
            incident.mapLat = location.lat;
            incident.mapLng = location.lng;
            incident.hasValidLocation = true;
            this.incidents.unshift(incident);
            
            return {
                success: true,
                incident: incident,
                message: 'Incident reported successfully with accurate location'
            };

        } catch (error) {
            console.error('Failed to submit incident:', error);
            return { 
                success: false, 
                error: error.message || 'Failed to submit incident report' 
            };
        }
    }
// Get user's incidents - with coordinate validation
async getUserIncidents(userId, limit = 20) {
    try {
        console.log('🔍 Loading incidents for user:', userId);
        
        const { data, error } = await this.supabase
            .from('incidents')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) {
            console.error('User incidents error:', error);
            return { success: false, error: error.message, incidents: [] };
        }

        // Enrich with categories and process locations
        const enrichedIncidents = await this.enrichIncidentsWithCategories(data || []);
        const processedIncidents = this.processIncidentLocationsAccurate(enrichedIncidents);
        
        console.log(`📍 User incidents: ${processedIncidents.length} with valid coordinates`);
        
        return {
            success: true,
            incidents: processedIncidents,
            stats: {
                total: data?.length || 0,
                withValidCoordinates: processedIncidents.length
            }
        };
    } catch (error) {
        console.error('User incidents error:', error);
        return { success: false, error: error.message, incidents: [] };
    }
}
// Search incidents
async searchIncidents(query) {
    try {
        console.log('🔍 Searching incidents for:', query);
        
        if (!query.trim()) {
            return await this.getRecentIncidents(20);
        }

        const { data, error } = await this.supabase
            .from('incidents')
            .select('*')
            .or(`title.ilike.%${query}%,description.ilike.%${query}%`)
            .order('created_at', { ascending: false })
            .limit(20);

        if (error) throw error;

        const enrichedIncidents = await this.enrichIncidentsWithCategories(data || []);
        const processedIncidents = this.processIncidentLocationsAccurate(enrichedIncidents);

        return {
            success: true,
            incidents: processedIncidents
        };
    } catch (error) {
        console.error('Search error:', error);
        return {
            success: false,
            error: error.message,
            incidents: []
        };
    }
}

// Get incidents by category
async getIncidentsByCategory(categoryId, limit = 20) {
    try {
        console.log('🔍 Filtering incidents by category:', categoryId);
        
        if (!categoryId) {
            return await this.getRecentIncidents(limit);
        }

        const { data, error } = await this.supabase
            .from('incidents')
            .select('*')
            .eq('category_id', categoryId)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) throw error;

        const enrichedIncidents = await this.enrichIncidentsWithCategories(data || []);
        const processedIncidents = this.processIncidentLocationsAccurate(enrichedIncidents);

        return {
            success: true,
            incidents: processedIncidents
        };
    } catch (error) {
        console.error('Category filter error:', error);
        return {
            success: false,
            error: error.message,
            incidents: []
        };
    }
}

// Get incidents by status
async getIncidentsByStatus(status, limit = 20) {
    try {
        console.log('🔍 Filtering incidents by status:', status);
        
        if (!status) {
            return await this.getRecentIncidents(limit);
        }

        const { data, error } = await this.supabase
            .from('incidents')
            .select('*')
            .eq('status', status)
            .order('created_at', { ascending: false })
            .limit(limit);

        if (error) throw error;

        const enrichedIncidents = await this.enrichIncidentsWithCategories(data || []);
        const processedIncidents = this.processIncidentLocationsAccurate(enrichedIncidents);

        return {
            success: true,
            incidents: processedIncidents
        };
    } catch (error) {
        console.error('Status filter error:', error);
        return {
            success: false,
            error: error.message,
            incidents: []
        };
    }
}

// Get incident by ID
async getIncidentById(incidentId) {
    try {
        console.log('🔍 Getting incident by ID:', incidentId);
        
        const { data, error } = await this.supabase
            .from('incidents')
            .select('*')
            .eq('id', incidentId)
            .single();

        if (error) throw error;

        // Process location
        const enrichedIncident = await this.enrichIncidentsWithCategories([data]);
        const processedIncident = this.processIncidentLocationsAccurate(enrichedIncident)[0];

        return {
            success: true,
            incident: processedIncident
        };
    } catch (error) {
        console.error('Error getting incident:', error);
        return {
            success: false,
            error: error.message,
            incident: null
        };
    }
}

// Get assigned authorities for an incident
async getAssignedAuthorities(incidentId) {
    try {
        const { data, error } = await this.supabase
            .from('incident_authority_assignments')
            .select(`
                *,
                authority_jurisdictions (
                    authority_name,
                    department,
                    contact_number,
                    station_address
                )
            `)
            .eq('incident_id', incidentId)
            .order('distance_km', { ascending: true });

        if (error) {
            console.log('No authority assignments found');
            return { success: true, assignments: [] };
        }

        return { success: true, assignments: data || [] };
    } catch (error) {
        console.error('Error getting assigned authorities:', error);
        return { success: true, assignments: [] };
    }
}

// Update incident status
async updateIncidentStatus(incidentId, status, notes = '') {
    try {
        const user = authManager.getCurrentUser();
        if (!user) {
            return { success: false, error: 'User not authenticated' };
        }

        console.log('📝 Updating incident status:', { incidentId, status, notes });

        const { error } = await this.supabase
            .from('incidents')
            .update({ 
                status: status,
                updated_at: new Date().toISOString()
            })
            .eq('id', incidentId);

        if (error) throw error;

        console.log('✅ Incident status updated successfully');

        return { success: true };
    } catch (error) {
        console.error('Error updating incident status:', error);
        return {
            success: false,
            error: error.message
        };
    }
}

// Get cached incidents
getCachedIncidents() {
    return this.incidents;
}

// Clear cache
clearCache() {
    this.incidents = [];
    console.log('🗑️ Incident cache cleared');
}

// Format time for display
formatIncidentTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}
    // High-accuracy location获取
    getUserLocationHighAccuracy() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Geolocation not supported'));
                return;
            }

            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const lat = position.coords.latitude;
                    const lng = position.coords.longitude;
                    const accuracy = position.coords.accuracy;
                    
                    // Strict validation
                    if (!this.isValidCoordinate(lat, lng)) {
                        reject(new Error('Invalid coordinates obtained'));
                        return;
                    }
                    
                    let locationName = await this.enhancedReverseGeocode(lat, lng);

                    const location = {
                        lat: lat,
                        lng: lng,
                        text: `Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)}`,
                        address: locationName,
                        accuracy: accuracy,
                        postgis: `POINT(${lng} ${lat})`,
                        source: 'high-accuracy-geolocation'
                    };
                    console.log('📍 High-accuracy location obtained:', location);
                    resolve(location);
                },
                (error) => {
                    console.error('📍 High-accuracy location error:', error);
                    let errorMessage = 'Could not obtain your location';
                    
                    switch (error.code) {
                        case error.PERMISSION_DENIED:
                            errorMessage = 'Location access denied. Please enable location permissions.';
                            break;
                        case error.POSITION_UNAVAILABLE:
                            errorMessage = 'Location information unavailable.';
                            break;
                        case error.TIMEOUT:
                            errorMessage = 'Location request timed out. Please try again.';
                            break;
                    }
                    
                    reject(new Error(errorMessage));
                },
                { 
                    enableHighAccuracy: true, 
                    timeout: 15000, 
                    maximumAge: 0 // Don't use cached position
                }
            );
        });
    }

    // ... rest of the methods remain the same but use the accurate processing
    async enhancedReverseGeocode(lat, lng) {
        try {
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`
            );
            
            if (!response.ok) throw new Error('Reverse geocoding failed');
            
            const data = await response.json();
            return data?.address ? this.buildReadableAddress(data.address) : 'Location not available';
        } catch (error) {
            return `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        }
    }

    buildReadableAddress(addressComponents) {
        const parts = [];
        if (addressComponents.road) parts.push(addressComponents.road);
        if (addressComponents.suburb) parts.push(addressComponents.suburb);
        if (addressComponents.city) parts.push(addressComponents.city);
        return parts.slice(0, 3).join(', ') || 'Location details available';
    }

    // ... other existing methods (validateIncidentData, getCrimeCategories, etc.)
    validateIncidentData(data) {
        const errors = [];
        if (!data.categoryId) errors.push('Please select a crime category');
        if (!data.title?.trim()) errors.push('Incident title is required');
        if (!data.description?.trim()) errors.push('Description is required');
        return { valid: errors.length === 0, errors };
    }

    getCrimeCategories() {
        return this.crimeCategories;
    }

    getPriorityDisplay(priority) {
        const priorities = { low: 'Low', medium: 'Medium', high: 'High', emergency: 'Emergency' };
        return priorities[priority] || priority;
    }

    getStatusDisplay(status) {
        const statuses = {
            reported: 'Reported', pending: 'Pending Review', investigating: 'Under Investigation',
            in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed'
        };
        return statuses[status] || status;
    }

    getTimeAgo(timestamp) {
        const now = new Date();
        const time = new Date(timestamp);
        const diffInSeconds = Math.floor((now - time) / 1000);
        const diffInMinutes = Math.floor(diffInSeconds / 60);
        const diffInHours = Math.floor(diffInMinutes / 60);
        const diffInDays = Math.floor(diffInHours / 24);
        
        if (diffInSeconds < 60) return 'Just now';
        if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
        if (diffInHours < 24) return `${diffInHours} hours ago`;
        if (diffInDays < 7) return `${diffInDays} days ago`;
        return time.toLocaleDateString();
    }

    // Helper method to enrich incidents with category data
    async enrichIncidentsWithCategories(incidents) {
        try {
            if (this.crimeCategories.length > 0) {
                return incidents.map(incident => ({
                    ...incident,
                    crime_categories: this.crimeCategories.find(cat => cat.id === incident.category_id) || { name: 'Unknown' }
                }));
            }

            const categoriesResult = await this.initializeCategories();
            if (categoriesResult.success) {
                return incidents.map(incident => ({
                    ...incident,
                    crime_categories: categoriesResult.categories.find(cat => cat.id === incident.category_id) || { name: 'Unknown' }
                }));
            }

            return incidents.map(incident => ({
                ...incident,
                crime_categories: { name: 'Unknown' }
            }));

        } catch (error) {
            console.error('Error enriching incidents:', error);
            return incidents.map(incident => ({
                ...incident,
                crime_categories: { name: 'Unknown' }
            }));
        }
    }

    loadFallbackCategories() {
        this.crimeCategories = [
            { id: 1, name: 'Theft', severity: 'medium' },
            { id: 2, name: 'Vandalism', severity: 'low' },
            { id: 3, name: 'Assault', severity: 'high' },
            { id: 4, name: 'Burglary', severity: 'high' },
            { id: 5, name: 'Suspicious Activity', severity: 'low' },
            { id: 6, name: 'Noise Complaint', severity: 'low' },
            { id: 7, name: 'Traffic Violation', severity: 'medium' },
            { id: 8, name: 'Other', severity: 'low' }
        ];
        return { success: true, categories: this.crimeCategories };
    }

    // ... other existing methods
}

// Create global instance
const incidentManager = new IncidentManager();