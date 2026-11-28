/**
 * Dashboard Sortable — módulo isolado (Conecta King).
 * Depende de window.DashboardCore (+ Cartao/Editor quando aplicável).
 * Gerado por scripts/extract-dashboard-save-sortable.js
 */
(function (global) {
    'use strict';

    function core() { return global.DashboardCore || {}; }
    function cartao() { return global.DashboardCartao || {}; }
    function editor() { return global.DashboardEditor || {}; }

    var __rawFetch = global.fetch.bind(global);

    var env = {
        get API_URL() {
            var c = core();
            if (typeof c.getApiUrl === 'function') return c.getApiUrl() || '';
            return global.API_URL || global.API_BASE || '';
        },
        get HEADERS() {
            var c = core();
            if (typeof c.getHeaders === 'function') return c.getHeaders() || {};
            return { 'Content-Type': 'application/json' };
        },
        get HEADERS_AUTH() {
            var c = core();
            if (typeof c.getAuthHeaders === 'function') return c.getAuthHeaders() || {};
            if (typeof c.getHeadersAuth === 'function') return c.getHeadersAuth() || {};
            return {};
        },
        safeFetch: function (url, options) {
            var c = core();
            if (typeof c.safeFetch === 'function') return c.safeFetch(url, options);
            return __rawFetch(url, Object.assign({ credentials: 'include' }, options || {}));
        },
        getDefaultIcon: function (t) {
            var c = core();
            if (typeof c.getDefaultIcon === 'function') return c.getDefaultIcon(t);
            return 'fas fa-link';
        },
        updateItemFromApiResponse: function () {
            var c = core();
            if (typeof c.updateItemFromApiResponse === 'function') return c.updateItemFromApiResponse.apply(c, arguments);
        },
        fetchProfileData: function () {
            var c = core();
            if (typeof c.fetchProfileData === 'function') return c.fetchProfileData.apply(c, arguments);
            if (typeof global.fetchProfileData === 'function') return global.fetchProfileData.apply(global, arguments);
        },
        renderEditor: function (data) {
            var e = editor();
            if (e && typeof e.renderEditor === 'function') return e.renderEditor(data);
            if (typeof global.renderEditor === 'function') return global.renderEditor(data);
        },
        updateLivePreviewFromForm: function () {
            var k = cartao();
            if (k && typeof k.updateLivePreviewFromForm === 'function') return k.updateLivePreviewFromForm();
            if (typeof global.updateLivePreviewFromForm === 'function') return global.updateLivePreviewFromForm();
        },
        initSortable: function () {
            if (global.DashboardSortable && typeof global.DashboardSortable.initSortable === 'function') {
                return global.DashboardSortable.initSortable();
            }
            var c = core();
            if (typeof c.initSortable === 'function') return c.initSortable();
        },
        saveItemOrder: function (order) {
            if (global.DashboardSortable && typeof global.DashboardSortable.saveItemOrder === 'function') {
                return global.DashboardSortable.saveItemOrder(order);
            }
            var c = core();
            if (typeof c.saveItemOrder === 'function') return c.saveItemOrder(order);
        },
        serializeBannerDestination: function () {
            var c = core();
            if (typeof c.serializeBannerDestination === 'function') return c.serializeBannerDestination.apply(c, arguments);
            return String(arguments[0] || '').trim();
        },
        bannerDestDisplayLabel: function (raw) {
            var c = core();
            if (typeof c.bannerDestDisplayLabel === 'function') return c.bannerDestDisplayLabel(raw);
            return String(raw || '').trim();
        },
        moduleListDisplayTitle: function (item) {
            var c = core();
            if (typeof c.moduleListDisplayTitle === 'function') return c.moduleListDisplayTitle(item);
            return (item && (item.title || item.item_type)) || 'Módulo';
        }
    };

    function getItemsContainer() {
        return (SELECTORS && SELECTORS.itemsContainer) || document.getElementById('items-container');
    }

    var SELECTORS = new Proxy({}, {
        get: function (_t, prop) {
            var c = core();
            var s = typeof c.getSelectors === 'function' ? c.getSelectors() : null;
            return s ? s[prop] : null;
        }
    });

    var fetch = function (url, options) {
        return env.safeFetch(url, options || {});
    };

async function saveItemOrder(itemsOrder) {
    try {
        var authHeaders = Object.assign(
            {},
            env.HEADERS,
            env.HEADERS_AUTH,
            { 'Content-Type': 'application/json' }
        );

        if (!authHeaders['X-CK-CSRF']) {
            try {
                var m = document.cookie.match(/(?:^|; )ck_csrf=([^;]*)/);
                if (m && m[1]) authHeaders['X-CK-CSRF'] = decodeURIComponent(m[1]);
            } catch (e) {}
        }

        // Atualizar a ordem de cada item no servidor (somente itens com ID numérico já persistidos)
        const validItems = itemsOrder.filter(item => item.id && /^\d+$/.test(String(item.id).trim()));
        if (!validItems.length) return;

        const updatePromises = validItems.map(item => {
            return fetch(`${env.API_URL}/api/profile/items/${item.id}`, {
                method: 'PUT',
                headers: authHeaders,
                credentials: 'include',
                body: JSON.stringify({ display_order: item.display_order })
            }).then(async function (res) {
                if (!res.ok) {
                    var errorTxt = await res.text().catch(function () { return ''; });
                    console.error('[DashboardSortable] Falha ao atualizar ordem do item ' + item.id + ' (HTTP ' + res.status + '):', errorTxt);
                    throw new Error('Falha HTTP ' + res.status);
                }
                return res.json().catch(function () { return {}; });
            });
        });

        await Promise.all(updatePromises);
        console.log('[DashboardSortable] Ordem dos módulos salva com sucesso.');
    } catch (error) {
        console.error('[DashboardSortable] Erro ao salvar ordem dos módulos:', error);
    }
}

if (window.DashboardCore) window.DashboardCore.initSortable = function () { return initSortable(); };
if (window.DashboardCore) window.DashboardCore.setupMoveButtons = function () { return setupMoveButtons(); };

function initSortable() {
    var container = getItemsContainer();
    if (!container) {
        console.warn('initSortable: itemsContainer não encontrado');
        return;
    }

    // Sempre registrar listeners dos botões de mover
    setupMoveButtons();

    // Verificar se há itens no container
    const items = container.querySelectorAll('.module-item');
    if (items.length === 0) {
        console.warn('initSortable: Nenhum item encontrado no container');
        return;
    }

    // Verificar se há handles de arraste
    const handles = container.querySelectorAll('.module-drag-handle');
    if (handles.length === 0) {
        console.warn('initSortable: Nenhum handle de arraste encontrado. Aguardando renderização...');
        setTimeout(() => {
            var c = getItemsContainer();
            if (c && c.querySelectorAll('.module-drag-handle').length > 0) {
                initSortable();
            }
        }, 100);
        return;
    }

    // Destruir instância anterior se existir
    if (container.sortable) {
        container.sortable.destroy();
        container.sortable = null;
    }

    // Detectar se é mobile - detecção universal para TODOS os mobiles
    const isMobile = window.innerWidth <= 768 ||
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent) ||
        ('ontouchstart' in window) ||
        (navigator.maxTouchPoints && navigator.maxTouchPoints > 1);

    container.sortable = new Sortable(container, {
        animation: 150,
        handle: '.module-drag-handle',
        delay: isMobile ? 80 : 0,
        delayOnTouchOnly: true,
        touchStartThreshold: isMobile ? 4 : 0,
        forceFallback: isMobile,
        fallbackOnBody: false,
        fallbackTolerance: isMobile ? 4 : 0,
        fallbackOffset: { x: 0, y: -8 },
        fallbackClass: 'sortable-fallback',
        scroll: true,
        scrollSensitivity: 20,
        scrollSpeed: 15,
        bubbleScroll: true,
        swapThreshold: 1,
        invertSwap: false,
        direction: 'vertical',
        emptyInsertThreshold: 5,
        disabled: false,
        draggable: '.module-item',
        ghostClass: 'sortable-ghost',
        chosenClass: 'sortable-chosen',
        dragClass: 'sortable-drag',
        filter: '.module-move-btn, .module-action-btn, .module-toggle, .module-toggle-input, .module-toggle-slider, button, a',
        preventOnFilter: false,
        onStart: function (evt) {
            try {
                document.body.style.userSelect = 'none';
                document.body.style.webkitUserSelect = 'none';

                if (evt.item && evt.item.style) {
                    evt.item.style.touchAction = 'none';
                    evt.item.style.webkitTouchCallout = 'none';
                    evt.item.style.pointerEvents = 'auto';
                    evt.item.style.position = 'relative';
                    evt.item.style.zIndex = '10000';
                    evt.item.style.transform = 'translateY(-10px) scale(1.05)';
                    evt.item.style.boxShadow = '0 12px 32px rgba(0, 0, 0, 0.5)';
                    evt.item.style.opacity = '0.95';
                }

                if (evt.item) {
                    evt.item.classList.add('sortable-dragging');

                    if (isMobile) {
                        evt.item.classList.add('sortable-dragging-mobile');

                        if (navigator.vibrate) {
                            navigator.vibrate(30);
                        }

                        evt.item.style.touchAction = 'none';
                    }
                }
            } catch (error) {
                console.error('Erro no onStart do Sortable:', error);
            }
        },
        onMove: function (evt) {
            return true;
        },
        onEnd: function (evt) {
            try {
                var c = getItemsContainer();

                if (isMobile) {
                    document.body.style.overflow = '';
                    document.body.style.touchAction = '';
                    document.documentElement.style.overflow = '';
                    document.documentElement.style.touchAction = '';
                }

                document.body.style.userSelect = '';
                document.body.style.webkitUserSelect = '';

                if (evt.item && evt.item.style) {
                    evt.item.style.touchAction = '';
                    evt.item.style.webkitTouchCallout = '';
                    evt.item.style.pointerEvents = '';
                    evt.item.style.transform = '';
                    evt.item.style.boxShadow = '';
                    evt.item.style.opacity = '';
                    evt.item.style.position = '';
                    evt.item.style.zIndex = '';
                }

                if (evt.item) {
                    evt.item.classList.remove('sortable-dragging', 'sortable-dragging-mobile', 'sortable-ghost', 'sortable-chosen', 'sortable-drag');
                }

                if (!c) return;

                const items = Array.from(c.querySelectorAll('.module-item'));
                const newOrder = items.map((item, index) => {
                    const itemId = item.dataset.id || item.getAttribute('data-id') || item.querySelector('[data-item-id]')?.dataset.itemId;
                    const displayOrder = index + 1;

                    if (itemId) {
                        item.dataset.displayOrder = displayOrder;
                        item.setAttribute('data-display-order', displayOrder);
                    }

                    return { id: itemId, display_order: displayOrder };
                }).filter(item => item.id);

                if (newOrder.length > 0 && evt.oldIndex !== evt.newIndex) {
                    saveItemOrder(newOrder).catch(err => {
                        console.error('Erro ao salvar ordem:', err);
                    });
                }

                env.updateLivePreviewFromForm();

                if (c && c.sortable) {
                    c.sortable.option('disabled', false);
                } else {
                    console.warn('Sortable não encontrado após drag - reinicializando...');
                    setTimeout(() => {
                        initSortable();
                    }, 100);
                }

            } catch (error) {
                console.error('Erro no onEnd do Sortable:', error);
                if (evt.item) {
                    evt.item.classList.remove('sortable-dragging', 'sortable-dragging-mobile');
                    if (evt.item.style) {
                        evt.item.style.touchAction = '';
                        evt.item.style.transform = '';
                    }
                }
                document.body.style.userSelect = '';
                document.body.style.webkitUserSelect = '';
            }
        }
    });

    setupMoveButtons();

    if (container.sortable) {
        container.sortable.option('disabled', false);
        container.sortable.option('swapThreshold', 1);
        container.sortable.option('invertSwap', false);
        container.sortable.option('scroll', true);
        container.sortable.option('fallbackOnBody', false);
    }
}

// Função para configurar botões de mover para cima/baixo
// Usa event delegation única para evitar múltiplos listeners
let moveButtonsHandler = null;

function setupMoveButtons() {
    if (moveButtonsHandler) {
        document.removeEventListener('click', moveButtonsHandler);
        moveButtonsHandler = null;
    }

    moveButtonsHandler = function (e) {
        const btn = e.target.closest('.module-move-btn');
        if (!btn) return;

        e.preventDefault();
        e.stopPropagation();

        const container = getItemsContainer();
        if (!container) {
            console.warn('setupMoveButtons: container #items-container não encontrado');
            return;
        }

        const itemEl = btn.closest('.module-item');
        if (!itemEl) {
            console.warn('setupMoveButtons: itemEl pai não encontrado');
            return;
        }

        const direction = btn.dataset.direction || (btn.classList.contains('move-up') ? 'up' : 'down');
        const items = Array.from(container.querySelectorAll('.module-item'));
        const currentIndex = items.indexOf(itemEl);

        if (currentIndex === -1) {
            console.warn('setupMoveButtons: itemEl não está na lista de itens do container');
            return;
        }

        let newIndex;
        if (direction === 'up' && currentIndex > 0) {
            newIndex = currentIndex - 1;
        } else if (direction === 'down' && currentIndex < items.length - 1) {
            newIndex = currentIndex + 1;
        } else {
            return; // Já está no topo ou no final
        }

        // Mover o elemento no DOM
        const targetItem = items[newIndex];
        if (direction === 'up') {
            container.insertBefore(itemEl, targetItem);
        } else {
            container.insertBefore(itemEl, targetItem.nextSibling);
        }

        // Feedback visual sutil
        itemEl.classList.add('sortable-chosen');
        setTimeout(() => itemEl.classList.remove('sortable-chosen'), 200);

        // Atualizar ordem no servidor E no DOM
        const updatedItems = Array.from(container.querySelectorAll('.module-item'));
        const newOrder = updatedItems.map((item, index) => {
            const id = item.dataset.id || item.getAttribute('data-id') || item.querySelector('[data-item-id]')?.dataset.itemId;
            const displayOrder = index + 1;

            if (id) {
                item.dataset.displayOrder = displayOrder;
                item.setAttribute('data-display-order', displayOrder);
            }

            return { id: id ? String(id).trim() : null, display_order: displayOrder };
        }).filter(item => item.id);

        if (newOrder.length > 0) {
            saveItemOrder(newOrder);
        }

        env.updateLivePreviewFromForm();
    };

    document.addEventListener('click', moveButtonsHandler);
}

// Auto-inicializar setupMoveButtons imediatamente
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', setupMoveButtons);
    } else {
        setupMoveButtons();
    }
}



    var DashboardSortable = {
        saveItemOrder: saveItemOrder,
        initSortable: initSortable,
        setupMoveButtons: setupMoveButtons
    };
    global.DashboardSortable = DashboardSortable;
    global.saveItemOrder = saveItemOrder;
    global.initSortable = initSortable;
    global.setupMoveButtons = setupMoveButtons;
    if (global.DashboardCore) {
        global.DashboardCore.initSortable = initSortable;
        global.DashboardCore.setupMoveButtons = setupMoveButtons;
        global.DashboardCore.saveItemOrder = saveItemOrder;
    }

})(typeof window !== 'undefined' ? window : this);
