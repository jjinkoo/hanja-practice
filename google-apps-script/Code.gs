function doGet() {
  return HtmlService.createHtmlOutput('<iframe src="https://jjinkoo.github.io/hanja-practice/" title="한자 급수 연습장" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>')
    .setTitle('한자 급수 연습장')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
