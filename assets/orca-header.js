/* Smart Scroll-direction header with interactive state protection & Categories dropdown */
if (!customElements.get('orca-sticky-header')) {
  customElements.define('orca-sticky-header', class extends HTMLElement {
    connectedCallback() {
      this.header = this.closest('.section-header');
      if (!this.header) return;

      this.header.classList.remove('shopify-section-header-hidden', 'animate');
      this.alwaysSticky = ['always', 'reduce-logo-size'].includes(this.dataset.stickyType);
      this.startTop = this.header.offsetTop;
      this.lastScroll = Math.max(0, window.pageYOffset || document.documentElement.scrollTop);
      this.direction = 0;
      this.distance = 0;
      this.threshold = 10;
      this.events = new AbortController();
      const signal = this.events.signal;

      this.measure = () => {
        this.headerHeight = this.header.offsetHeight;
        document.documentElement.style.setProperty('--header-height', `${this.headerHeight}px`);
      };
      this.measure();
      this.observer = new ResizeObserver(this.measure);
      this.observer.observe(this.header);

      this.querySelectorAll('details').forEach((details) => {
        details.addEventListener('toggle', () => {
          details.querySelector(':scope > summary')?.setAttribute('aria-expanded', String(details.open));
          if (details.open) {
            this.reveal();
          }
        }, { signal });
      });

      window.addEventListener('resize', () => {
        const drawer = this.querySelector('header-drawer[data-breakpoint="tablet"]');
        const details = drawer?.querySelector('details');
        if (window.innerWidth >= 990 && details?.open) {
          drawer.closeMenuDrawer(new Event('resize'), details.querySelector('summary'));
        }
      }, { signal });

      if (this.dataset.stickyType === 'none') return;

      window.addEventListener('scroll', () => {
        if (this.frame) return;
        this.frame = requestAnimationFrame(() => {
          this.frame = null;
          this.onScroll();
        });
      }, { passive: true, signal });

      this.addEventListener('focusin', () => {
        this.reveal();
      }, { signal });

      this.addEventListener('preventHeaderReveal', () => {
        this.preventRevealUntil = performance.now() + 150;
      }, { signal });

      this.onScroll();
    }

    disconnectedCallback() {
      this.events?.abort();
      this.observer?.disconnect();
      if (this.frame) {
        cancelAnimationFrame(this.frame);
        this.frame = null;
      }
    }

    isInteracting() {
      if (this.preventHide) return true;

      // Search open
      const searchOpen = this.querySelector('.header__search details[open], .search-modal[open], .orca-search--open');
      if (searchOpen) return true;

      // Drawer open
      const drawerOpen = this.querySelector('header-drawer details[open], .menu-drawer-container[open], .menu-opening');
      if (drawerOpen) return true;

      // Categories or menu dropdown open
      const dropdownOpen = this.querySelector('.categories-dropdown[open], header-categories-dropdown details[open]');
      if (dropdownOpen) return true;

      // Input, search field, or editable element focused within header
      const activeEl = document.activeElement;
      if (activeEl && this.contains(activeEl)) {
        if (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable) {
          return true;
        }
      }

      return false;
    }

    onScroll() {
      const scroll = Math.max(0, window.pageYOffset || document.documentElement.scrollTop);
      const delta = scroll - this.lastScroll;
      const pastHeader = scroll > (this.startTop + (this.headerHeight || 80));

      // Keep navbar revealed whenever the user is interacting with search, dropdowns, or drawer
      if (this.isInteracting()) {
        this.lastScroll = scroll;
        this.distance = 0;
        this.reveal();
        return;
      }

      // At the top of the page: always show the navbar
      if (scroll <= Math.max(5, this.startTop)) {
        this.header.classList.remove('shopify-section-header-hidden', 'scrolled-past-header');
        this.header.classList.add('shopify-section-header-sticky');
        this.lastScroll = scroll;
        this.distance = 0;
        return;
      }

      this.header.classList.toggle('scrolled-past-header', pastHeader);

      if (!pastHeader) {
        this.header.classList.remove('shopify-section-header-hidden');
        this.header.classList.add('shopify-section-header-sticky');
        this.lastScroll = scroll;
        this.distance = 0;
        return;
      }

      if (this.alwaysSticky) return;

      const direction = Math.sign(delta);
      if (direction !== this.direction) {
        this.distance = 0;
        this.direction = direction;
      }
      this.distance += Math.abs(delta);

      // Ignore micro-scroll movements below threshold to prevent flickering
      if (this.distance < this.threshold) return;

      if (direction > 0) {
        // Scrolling down -> hide navbar smoothly
        this.hide();
      } else if (direction < 0 && !(performance.now() < this.preventRevealUntil)) {
        // Scrolling up -> reveal navbar smoothly
        this.reveal();
      }

      this.lastScroll = scroll;
    }

    hide() {
      if (this.dataset.stickyType === 'none' || this.alwaysSticky) return;
      this.header.classList.add('shopify-section-header-sticky', 'shopify-section-header-hidden', 'animate');
    }

    reveal() {
      if (this.dataset.stickyType === 'none') return;
      this.header.classList.add('shopify-section-header-sticky', 'animate');
      this.header.classList.remove('shopify-section-header-hidden');
    }
  });
}

// Categories dropdown custom element
if (!customElements.get('header-categories-dropdown')) {
  customElements.define('header-categories-dropdown', class extends HTMLElement {
    connectedCallback() {
      this.details = this.querySelector('details');
      this.summary = this.querySelector('summary');
      if (!this.details || !this.summary) return;

      let closeTimeout = null;

      const openDropdown = () => {
        clearTimeout(closeTimeout);
        if (!this.details.open) {
          this.details.open = true;
          this.summary.setAttribute('aria-expanded', 'true');
        }
      };

      const closeDropdown = () => {
        closeTimeout = setTimeout(() => {
          this.details.open = false;
          this.summary.setAttribute('aria-expanded', 'false');
        }, 160);
      };

      // Hover on desktop
      this.addEventListener('mouseenter', () => {
        if (window.innerWidth >= 990) {
          openDropdown();
        }
      });

      this.addEventListener('mouseleave', () => {
        if (window.innerWidth >= 990) {
          closeDropdown();
        }
      });

      // Click outside handling
      document.addEventListener('click', (event) => {
        if (!this.contains(event.target) && this.details.open) {
          this.details.open = false;
          this.summary.setAttribute('aria-expanded', 'false');
        }
      });

      // Escape to close
      this.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && this.details.open) {
          this.details.open = false;
          this.summary.setAttribute('aria-expanded', 'false');
          this.summary.focus();
        }
      });
    }
  });
}
