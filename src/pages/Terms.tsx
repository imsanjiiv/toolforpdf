import InfoPage from "@/components/InfoPage";

const Terms = () => (
  <InfoPage title="Terms of Use" updated="23 December 2026">
    <section>
      <h2>Using the tools</h2>
      <p>ToolForPDF is free to use, without an account. By using it you agree to these terms.</p>
    </section>
    <section>
      <h2>Your files are your responsibility</h2>
      <ul>
        <li>Only work with files you have the right to use.</li>
        <li>Only remove a password from a document you are allowed to open.</li>
        <li>Keep your original files. The tools create new files and never change your originals, but you should check each result before relying on it.</li>
        <li>A password you set with Protect PDF cannot be recovered by us if you forget it.</li>
      </ul>
    </section>
    <section>
      <h2>No guarantee</h2>
      <p>
        The tools are provided as they are, without any guarantee that they are free of errors or suitable for a
        particular purpose. Converted documents can differ from the original; each converter states what it keeps and
        what it leaves out. To the extent the law allows, we are not liable for loss or damage arising from use of the
        site.
      </p>
    </section>
    <section>
      <h2>Changes</h2>
      <p>These terms may be updated. The date at the top shows the latest version.</p>
    </section>
    <section>
      <h2>Contact</h2>
      <p>Questions about these terms: <a href="mailto:sanjeev753304@gmail.com">sanjeev753304@gmail.com</a></p>
    </section>
  </InfoPage>
);

export default Terms;
