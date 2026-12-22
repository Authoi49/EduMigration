ieltimer = setInterval(() => {
  ieltsIdx = (ieltsIdx + 1) % EDU_DATA.ieltsSuccessList.length;
  renderIelts();
}, 3000);
visaTimer = setInterval(() => {
  visaIdx = (visaIdx + 1) % EDU_DATA.visaSuccessList.length;
  renderVisa();
}, 3000);

document.getElementById('ielts-prev')?.addEventListener('click', () => {
  ieltsIdx = (ieltsIdx - 1 + EDU_DATA.ieltsSuccessList.length) % EDU_DATA.ieltsSuccessList.length;
  renderIelts();
});
document.getElementById('ielts-next')?.addEventListener('click', () => {
  ieltsIdx = (ieltsIdx + 1) % EDU_DATA.ieltsSuccessList.length;
  renderIelts();
});
document.getElementById('cf-prev')?.addEventListener('click', () => {
  visaIdx = (visaIdx - 1 + EDU_DATA.visaSuccessList.length) % EDU_DATA.visaSuccessList.length;
  renderVisa();
});
document.getElementById('cf-next')?.addEventListener('click', () => {
  visaIdx = (visaIdx + 1) % EDU_DATA.visaSuccessList.length;
  renderVisa();
});
