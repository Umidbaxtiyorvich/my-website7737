/**
 * Universal Rendering Fix for Cross-Browser Compatibility
 * This script ensures all content in boshombor.html is visible across all browsers
 */

(function() {
    'use strict';

    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    function init() {
        // Start aggressive rendering fix
        startRenderingFix();
        
        // Also start on page show (back/forward navigation)
        window.addEventListener('pageshow', function(e) {
            if (e.persisted) {
                setTimeout(startRenderingFix, 100);
            }
        });
    }

    function startRenderingFix() {
        // Force all sections to render immediately
        forceRenderAllSections();
        
        // Set up continuous monitoring
        setInterval(forceRenderAllSections, 500);
        
        // Monitor for section changes
        observeSectionChanges();
        
        // Force render on visibility change
        document.addEventListener('visibilitychange', function() {
            if (!document.hidden) {
                setTimeout(forceRenderAllSections, 100);
            }
        });
    }

    function forceRenderAllSections() {
        // Get all sections
        const sections = document.querySelectorAll('.section');
        
        sections.forEach(section => {
            const isActive = section.classList.contains('active') || 
                           section.hasAttribute('data-active') ||
                           section.getAttribute('aria-hidden') === 'false';
            
            if (isActive) {
                // Remove any conflicting classes
                section.classList.remove('hidden', 'invisible');
                section.classList.add('active');
                section.setAttribute('aria-hidden', 'false');
                
                // Force visible with inline styles - most aggressive approach
                section.style.setProperty('display', 'block', 'important');
                section.style.setProperty('visibility', 'visible', 'important');
                section.style.setProperty('opacity', '1', 'important');
                section.style.setProperty('height', 'auto', 'important');
                section.style.setProperty('overflow', 'visible', 'important');
                section.style.setProperty('position', 'relative', 'important');
                section.style.setProperty('left', 'auto', 'important');
                section.style.setProperty('pointer-events', 'auto', 'important');
                section.style.setProperty('z-index', '1', 'important');
                
                // Force reflow multiple times
                void section.offsetHeight;
                void section.offsetWidth;
                void section.scrollHeight;
                void section.clientHeight;
                
                // Also force reflow on parent
                const parent = section.parentElement;
                if (parent) {
                    void parent.offsetHeight;
                }
                
                // Check if tbody elements are empty and need rendering
                const tbodies = section.querySelectorAll('tbody');
                tbodies.forEach(tbody => {
                    if (tbody) {
                        // Force tbody to be visible
                        tbody.style.setProperty('display', 'table-row-group', 'important');
                        tbody.style.setProperty('visibility', 'visible', 'important');
                        void tbody.offsetHeight;
                        
                        if (tbody.children.length === 0) {
                            // Trigger render by dispatching custom event
                            const sectionId = section.id || section.getAttribute('data-section') || section.getAttribute('id');
                            if (sectionId) {
                                window.dispatchEvent(new CustomEvent('force-render', { 
                                    detail: { section: sectionId } 
                                }));
                            }
                        }
                    }
                });
                
                // Force all table elements to be visible
                const tables = section.querySelectorAll('table');
                tables.forEach(table => {
                    table.style.setProperty('display', 'table', 'important');
                    table.style.setProperty('visibility', 'visible', 'important');
                    void table.offsetHeight;
                });
                
                // Force all child elements to be visible (except those that should be hidden)
                const hiddenElements = section.querySelectorAll('[style*="display: none"], [style*="visibility: hidden"], [style*="opacity: 0"]');
                hiddenElements.forEach(el => {
                    if (!el.classList.contains('should-be-hidden') && 
                        !el.hasAttribute('data-keep-hidden') &&
                        !el.closest('.should-be-hidden')) {
                        el.style.removeProperty('display');
                        el.style.removeProperty('visibility');
                        el.style.removeProperty('opacity');
                    }
                });
            } else {
                // Ensure inactive sections are hidden
                section.classList.remove('active');
                section.setAttribute('aria-hidden', 'true');
                section.style.setProperty('display', 'none', 'important');
                section.style.setProperty('visibility', 'hidden', 'important');
                section.style.setProperty('opacity', '0', 'important');
                section.style.setProperty('height', '0', 'important');
                section.style.setProperty('overflow', 'hidden', 'important');
            }
        });
        
        // Force all images to load
        const images = document.querySelectorAll('img[data-src], img[src]');
        images.forEach(img => {
            if (img.src && !img.complete) {
                img.loading = 'eager';
                const tempImg = new Image();
                tempImg.onload = function() {
                    img.style.setProperty('display', 'block', 'important');
                    img.style.setProperty('visibility', 'visible', 'important');
                    img.style.setProperty('opacity', '1', 'important');
                };
                tempImg.onerror = function() {
                    img.style.setProperty('display', 'none', 'important');
                };
                tempImg.src = img.src || img.getAttribute('data-src') || '';
            }
        });
    }

    function observeSectionChanges() {
        // Watch for class changes on sections
        const observer = new MutationObserver(function(mutations) {
            mutations.forEach(function(mutation) {
                if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                    const target = mutation.target;
                    if (target.classList.contains('section')) {
                        setTimeout(forceRenderAllSections, 50);
                    }
                }
            });
        });

        // Observe all sections
        const sections = document.querySelectorAll('.section');
        sections.forEach(section => {
            observer.observe(section, {
                attributes: true,
                attributeFilter: ['class']
            });
        });

        // Also observe the container for new sections
        const container = document.querySelector('.main-content, .content-wrapper, body');
        if (container) {
            observer.observe(container, {
                childList: true,
                subtree: true
            });
        }
    }

    // Override any existing setSection function to ensure our fix runs
    let originalSetSection = null;
    
    // Try to find setSection function
    if (typeof window.setSection === 'function') {
        originalSetSection = window.setSection;
    } else {
        // Try to find it in the global scope or as a method
        const scripts = document.querySelectorAll('script');
        scripts.forEach(script => {
            if (script.textContent && script.textContent.includes('function setSection')) {
                // Extract and wrap
                try {
                    eval('if (typeof setSection === "function") { originalSetSection = setSection; }');
                } catch(e) {}
            }
        });
    }
    
    // Create wrapper
    window.setSection = function(sectionName) {
        // Call original function if it exists
        let result;
        if (originalSetSection) {
            try {
                result = originalSetSection.apply(this, arguments);
            } catch(e) {
                console.warn('Error calling original setSection:', e);
            }
        }
        
        // Immediately activate the section
        const section = document.querySelector(`[data-section="${sectionName}"], #${sectionName}, .section[data-section="${sectionName}"]`);
        if (section) {
            section.classList.add('active');
            section.setAttribute('aria-hidden', 'false');
            section.style.setProperty('display', 'block', 'important');
            section.style.setProperty('visibility', 'visible', 'important');
            section.style.setProperty('opacity', '1', 'important');
            void section.offsetHeight;
        }
        
        // Force render multiple times with increasing delays
        const delays = [0, 10, 25, 50, 100, 200, 300, 500, 1000];
        delays.forEach(delay => {
            setTimeout(() => {
                forceRenderAllSections();
                if (section) {
                    section.classList.add('active');
                    void section.offsetHeight;
                }
            }, delay);
        });
        
        // Use requestAnimationFrame for smoother rendering
        if (window.requestAnimationFrame) {
            requestAnimationFrame(() => {
                forceRenderAllSections();
                if (section) {
                    section.classList.add('active');
                    void section.offsetHeight;
                }
            });
        }
        
        return result;
    };

    // Listen for custom render events
    window.addEventListener('force-render', function(e) {
        if (e.detail && e.detail.section) {
            const section = document.querySelector(`[data-section="${e.detail.section}"], #${e.detail.section}`);
            if (section) {
                section.classList.add('active');
                forceRenderAllSections();
            }
        }
    });

    // Force initial render
    setTimeout(forceRenderAllSections, 100);
    setTimeout(forceRenderAllSections, 500);
    setTimeout(forceRenderAllSections, 1000);

    console.log('Render fix initialized');
})();

