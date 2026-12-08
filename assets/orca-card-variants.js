/* Orca card variant picker — updates price, image, links and quick-add on product cards. */
if (!customElements.get('orca-card-variants')) {
  class OrcaCardVariants extends HTMLElement {
    connectedCallback() {
      if (this._ready) return;
      this._ready = true;
      try {
        this.variants = JSON.parse(this.querySelector('[data-variants]').textContent);
      } catch (e) {
        this.variants = [];
      }
      this.card = this.closest('.card-wrapper') || this.closest('.grid__item') || this.parentElement;
      this.productUrl = this.dataset.productUrl;

      this.addEventListener('click', (event) => {
        const btn = event.target.closest('.orca-cv__value');
        if (!btn || !this.contains(btn)) return;
        event.preventDefault();
        event.stopPropagation();
        this.select(btn);
      });

      // Sync price/form with the preselected variant (replaces "From $x" ranges).
      const initial = this.findVariant(this.selectedOptions());
      if (initial) this.apply(initial, false);
    }

    groups() {
      return Array.from(this.querySelectorAll('.orca-cv__option'));
    }

    selectedOptions() {
      return this.groups().map((group) => {
        const pressed = group.querySelector('.orca-cv__value[aria-pressed="true"]');
        return pressed ? pressed.dataset.value : null;
      });
    }

    findVariant(options) {
      return this.variants.find((v) => options.every((val, i) => val === null || v.options[i] === val));
    }

    select(btn) {
      const group = btn.closest('.orca-cv__option');
      const index = Number(group.dataset.optionIndex);
      group.querySelectorAll('.orca-cv__value').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));

      let options = this.selectedOptions();
      let variant = this.findVariant(options);

      // No exact match: fall back to the best variant for the clicked value.
      if (!variant) {
        const candidates = this.variants.filter((v) => v.options[index] === btn.dataset.value);
        variant = candidates.find((v) => v.available) || candidates[0];
        if (!variant) return;
        this.groups().forEach((g, i) => {
          g.querySelectorAll('.orca-cv__value').forEach((b) =>
            b.setAttribute('aria-pressed', String(b.dataset.value === variant.options[i]))
          );
        });
      }

      this.apply(variant, true);
    }

    apply(variant, swapImage) {
      // Selected labels
      this.groups().forEach((g, i) => {
        const label = g.querySelector('[data-selected]');
        if (label) label.textContent = variant.options[i];
      });

      const card = this.card;
      if (!card) return;

      // Price
      const price = card.querySelector('.card-price .price');
      if (price) {
        price.classList.toggle('price--on-sale', variant.onSale);
        price.classList.toggle('price--sold-out', !variant.available);
        price.classList.remove('price--no-compare');
        price.querySelectorAll('.price__regular .price-item--regular, .price__sale .price-item--sale').forEach((el) => {
          el.textContent = variant.price;
        });
        price.querySelectorAll('.price__sale s.price-item--regular').forEach((el) => {
          el.textContent = variant.onSale ? variant.compare : '';
        });
      }

      // Image
      if (swapImage && variant.img) {
        const img = card.querySelector('.card__media img');
        if (img) {
          if (variant.srcset) img.srcset = variant.srcset;
          img.src = variant.img;
        }
      }

      // Links
      if (this.productUrl) {
        const url = `${this.productUrl}${this.productUrl.includes('?') ? '&' : '?'}variant=${variant.id}`;
        card.querySelectorAll(`a[href^="${this.productUrl.split('?')[0]}"]`).forEach((a) => {
          if (!a.classList.contains('orca-cv__more')) a.href = url;
        });
      }

      // Quick add
      const idInput = card.querySelector('.quick-add input[name="id"]');
      if (idInput) {
        idInput.value = variant.id;
        idInput.disabled = !variant.available;
        idInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      const submit = card.querySelector('.quick-add product-form .quick-add__submit');
      if (submit) {
        submit.disabled = !variant.available;
        const label = submit.querySelector('span:not(.sold-out-message):not(.icon-wrap)');
        if (label) {
          if (!submit.dataset.addLabel) submit.dataset.addLabel = label.textContent.trim();
          const soldOut = submit.querySelector('.sold-out-message');
          label.textContent = variant.available
            ? submit.dataset.addLabel
            : (soldOut && soldOut.textContent.trim()) || 'Sold out';
        }
      }
    }
  }

  customElements.define('orca-card-variants', OrcaCardVariants);
}
