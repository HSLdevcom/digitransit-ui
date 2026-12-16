/**
 * Keeps `data-input-modality` on the root element as `keyboard` after Tab is pressed and as
 * `pointer` after a mouse, touch or pen press. Text inputs match :focus-visible also when
 * clicked, so styles that differ for keyboard and pointer focus read this attribute.
 */
export default function initInputModality() {
  const root = document.documentElement;
  document.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Tab') {
        root.dataset.inputModality = 'keyboard';
      }
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    () => {
      root.dataset.inputModality = 'pointer';
    },
    true,
  );
}
