/* Sends an enquiry through Web3Forms. Resolves to true only when the service
   confirms it, so the page never thanks someone for a request that was lost. */
window.TVS_CONTACT = {
  email: "tvsignalsolutions.co.nz@gmail.com",
  phone: "022 074 6441",
  // Public by design: Web3Forms keys only allow sending to the owner's inbox.
  formKey: "6b287001-081b-410b-8a83-0603d8c6cc7b",
};

window.submitLead = async function (data, subject) {
  try {
    const response = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: window.TVS_CONTACT.formKey,
        subject,
        from_name: "TV Signal Solutions Website",
        ...data,
      }),
    });
    return (await response.json()).success === true;
  } catch (error) {
    return false;
  }
};

/* A ready-to-send email with the same details, for when the form can't. */
window.leadMailto = function (data, subject) {
  const body = Object.entries(data)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
  return `mailto:${window.TVS_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};
