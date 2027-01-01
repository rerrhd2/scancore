const glassTabs = document.querySelector('.scanner-card > .tabs');
const glassButtons = Array.from(glassTabs.querySelectorAll('.tab'));

function moveGlassTab() {
  const index = glassButtons.findIndex(button => button.classList.contains('active'));
  glassTabs.style.setProperty('--tab-index', Math.max(0, index));
  glassButtons.forEach((button, position) => {
    button.tabIndex = position === index ? 0 : -1;
  });
}

glassButtons.forEach((button, index) => {
  button.addEventListener('click', moveGlassTab);
  button.addEventListener('keydown', event => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % glassButtons.length;
    else if (event.key === 'ArrowLeft') next = (index + glassButtons.length - 1) % glassButtons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = glassButtons.length - 1;
    else return;
    event.preventDefault();
    glassButtons[next].click();
    glassButtons[next].focus();
  });
});

document.getElementById('chooseFileBtn').addEventListener('click', () => {
  document.getElementById('fileInput').click();
});

moveGlassTab();
