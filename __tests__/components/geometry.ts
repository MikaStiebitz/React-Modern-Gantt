/**
 * jsdom has no layout. This gives the scroller a width of 1000 px with a list
 * of 200 px, so that code that measures runs as it does in a browser.
 */
export function mockGeometry() {
  const width = (element: HTMLElement) =>
    element.classList.contains("rmg-task-list") ? 200 : 1000;
  const spies = [
    vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        return width(this);
      }),
    vi
      .spyOn(HTMLElement.prototype, "offsetWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        return width(this);
      }),
    vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const isGrid = this.classList.contains("rmg-timeline-grid");
        const scroller = this.closest(".rmg-container");
        const left = isGrid ? 200 - (scroller?.scrollLeft ?? 0) : 0;
        return new DOMRect(left, 0, width(this), 400);
      }),
  ];
  return () => spies.forEach((spy) => spy.mockRestore());
}
