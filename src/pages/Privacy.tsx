import InfoPage from "@/components/InfoPage";

const Privacy = () => (
  <InfoPage title="Privacy Policy" updated="23 December 2026">
    <section>
      <h2>Your files</h2>
      <p>
        The tools on ToolForPDF do their work inside your web browser, on your own device. The files you choose, the
        passwords you type and the files you download are not sent to us or to anyone else, and we cannot see them.
        They are held in your browser's memory only while the page is open.
      </p>
    </section>
    <section>
      <h2>The optional conversion server</h2>
      <p>
        Four converters, Word to PDF, Excel to PDF, PowerPoint to PDF and PDF to Word, can offer a second way of
        converting called “Conversion server, best quality”. It appears only when a conversion server is connected to
        this site. It is never used unless you select it and tick the box agreeing to the upload, for that document.
      </p>
      <ul>
        <li>Only the one document you are converting is sent, over an encrypted connection. Passwords are never sent.</li>
        <li>The document is converted in its own temporary folder, with macros switched off.</li>
        <li>The upload and the converted file are deleted from the server as soon as the result has been sent back to you. Nothing is kept, and file names and contents are not logged.</li>
        <li>If you choose “On this device” instead, nothing is uploaded.</li>
      </ul>
      <p className="mt-2">All other tools, including Protect PDF and Unlock PDF, always run on your device only.</p>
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
