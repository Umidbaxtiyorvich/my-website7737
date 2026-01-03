// Universal Render System - Barcha brauzerlar uchun
(function() {
    'use strict';
    
    // Universal render wrapper
    window.UniversalRender = {
        // Elementni topish va render qilish
        renderToElement: function(elementId, renderFunction, forceShow = false) {
            if (!elementId || !renderFunction) return;
            
            const findAndRender = (attempt = 0) => {
                const element = document.getElementById(elementId);
                if (element) {
                    // Force show section
                    if (forceShow) {
                        const section = element.closest('.section');
                        if (section) {
                            section.classList.add('active');
                            section.style.cssText = 'display: block !important; visibility: visible !important; opacity: 1 !important;';
                            section.offsetHeight; // Force reflow
                        }
                    }
                    
                    // Render
                    try {
                        renderFunction(element);
                    } catch (e) {
                        console.error('Render error:', e);
                    }
                    
                    // Force reflow
                    element.offsetHeight;
                    element.offsetWidth;
                    void element.offsetHeight;
                    
                    return true;
                } else if (attempt < 10) {
                    // Retry
                    setTimeout(() => findAndRender(attempt + 1), 50 * (attempt + 1));
                }
                return false;
            };
            
            // RequestAnimationFrame ishlatish
            if (window.requestAnimationFrame) {
                requestAnimationFrame(() => {
                    findAndRender();
                });
            } else {
                findAndRender();
            }
        },
        
        // Sectionni ko'rsatish va render qilish
        showAndRender: function(sectionName, renderFunction) {
            if (!sectionName || !renderFunction) return;
            
            const showSection = () => {
                const sections = document.querySelectorAll(`[data-section="${sectionName}"]`);
                sections.forEach(section => {
                    if (section.classList.contains('section') && !section.hasAttribute('data-always-show')) {
                        section.classList.add('active');
                        section.style.cssText = 'display: block !important; visibility: visible !important; opacity: 1 !important; height: auto !important; overflow: visible !important;';
                        section.offsetHeight; // Force reflow
                        section.offsetWidth; // Force reflow
                        void section.offsetHeight; // Force reflow
                    }
                });
            };
            
            // Sectionni ko'rsatish
            showSection();
            
            // Render funksiyasini chaqirish
            if (window.requestAnimationFrame) {
                requestAnimationFrame(() => {
                    renderFunction();
                    requestAnimationFrame(() => {
                        renderFunction();
                    });
                });
            } else {
                renderFunction();
            }
            
            // Bir necha marta urinib ko'rish
            setTimeout(renderFunction, 0);
            setTimeout(renderFunction, 50);
            setTimeout(renderFunction, 100);
            setTimeout(renderFunction, 200);
            setTimeout(renderFunction, 300);
            setTimeout(renderFunction, 500);
        },
        
        // Barcha tbody elementlarini topish va render qilish
        renderAllTbody: function(sectionName, renderMap) {
            if (!sectionName || !renderMap) return;
            
            const render = () => {
                const section = document.querySelector(`[data-section="${sectionName}"].section.active`);
                if (!section) {
                    // Sectionni ko'rsatish
                    const sections = document.querySelectorAll(`[data-section="${sectionName}"]`);
                    sections.forEach(sec => {
                        if (sec.classList.contains('section') && !sec.hasAttribute('data-always-show')) {
                            sec.classList.add('active');
                            sec.style.cssText = 'display: block !important; visibility: visible !important; opacity: 1 !important;';
                            sec.offsetHeight; // Force reflow
                        }
                    });
                }
                
        // Barcha tbody elementlarini render qilish
        Object.keys(renderMap).forEach(tbodyId => {
          const findAndRender = (attempt = 0) => {
            const tbody = document.getElementById(tbodyId);
            if (tbody && renderMap[tbodyId]) {
              try {
                renderMap[tbodyId](tbody);
                // Force reflow
                tbody.offsetHeight;
                tbody.offsetWidth;
                void tbody.offsetHeight;
                // Force repaint
                tbody.style.display = 'table-row-group';
                void tbody.offsetHeight;
                tbody.style.display = '';
                return true;
              } catch (e) {
                console.error('Render error for', tbodyId, e);
              }
            } else if (attempt < 20) {
              // Retry - element topilmasa
              setTimeout(() => findAndRender(attempt + 1), 50 * (attempt + 1));
            }
            return false;
          };
          
          findAndRender();
        });
            };
            
            // RequestAnimationFrame ishlatish
            if (window.requestAnimationFrame) {
                requestAnimationFrame(() => {
                    render();
                    requestAnimationFrame(() => {
                        render();
                    });
                });
            } else {
                render();
            }
            
            // Bir necha marta urinib ko'rish
            setTimeout(render, 0);
            setTimeout(render, 50);
            setTimeout(render, 100);
            setTimeout(render, 200);
            setTimeout(render, 300);
            setTimeout(render, 500);
        }
    };
    
    // DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            console.log('Universal Render System loaded');
        });
    } else {
        console.log('Universal Render System loaded');
    }
})();

