import InfoPage from "@/components/InfoPage";

const Privacy = () => (
  <InfoPage title="Privacy Policy" updated="23 December 2026">
    <section>
      <h2>Your files</h2>
      <p>
        Every tool on ToolForPDF does its work inside your web browser, on your own device. The files you choose, the
        passwords you type and the files you download are not sent to us or to anyone else, and we cannot see them.
        They are held in your browser's memory only while the page is open.
      </p>
    </section>
    <section>
      <h2>Accounts</h2>
      <p>There are no accounts. We do not ask for your name, email address or payment details.</p>
    </section>
    <section>
      <h2>What is stored on your device</h2>
      <p>Only your choice of light or dark mode, so the site looks the same on your next visit. No advertising cookies are used.</p>
    </section>
    <section>
      <h2>What your browser downloads</h2>
      <ul>
        <li>The site's own program code, from our hosting provider.</li>
        <li>The fonts, from Google Fonts.</li>
        <li>The English text-recognition model, from the jsDelivr network, the first time you switch on text recognition in PDF to Word.</li>
      </ul>
      <p className="mt-2">
        As with any website, these providers receive technical details such as your IP address and browser type when a
        file is requested. Your documents are never part of these requests.
      </p>
    </section>
    <section>
      <h2>Visit statistics</h2>
      <p>
        Our hosting provider records basic, non-personal information about visits, such as which pages were opened, so
        we can see which tools are used. It contains no file names and no file contents.
      </p>
    </section>
    <section>
      <h2>Contact</h2>
      <p>Questions about this policy: <a href="mailto:sanjeev753304@gmail.com">sanjeev753304@gmail.com</a></p>
    </section>
  </InfoPage>
);

export default Privacy;
