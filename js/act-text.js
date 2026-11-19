// The text of the Right to Information Act, 2005 and the central RTI Rules, 2012 that
// this site quotes. Every entry is copied word for word from the source it names, so the
// page and the agents can quote the law instead of paraphrasing it from memory.
//
// Sources, read on 19 Nov 2026:
// - ACT: "The Right to Information Act, 2005 [As on the 18th November, 2025]", the English
//   version published by the Department of Personnel and Training on rti.gov.in.
// - RULES: "Right to Information Rules, 2012", G.S.R. 603(E), Gazette of India,
//   31 July 2012, as published by NITI Aayog. These are the central Rules. Each State
//   makes its own rules for fees and appeals to its own public authorities.
// - PORTAL: the RTI Online guidelines and FAQ on rtionline.gov.in (DoPT).

/**
 * Holds the quoted provisions and the sources they come from.
 */
export class ActText {
  /**
   * Where each kind of entry comes from.
   */
  static SOURCES = {
    act: {
      title: "The Right to Information Act, 2005 (as on 18 November 2025), DoPT English version",
      url: "https://rti.dopt.gov.in/Writereaddata/RTI%20Act,%202005%20(Amended)-English%20Version.PDF",
    },
    rules: {
      title: "Right to Information Rules, 2012, G.S.R. 603(E), 31 July 2012 (central Rules)",
      url: "https://niti.gov.in/sites/default/files/2025-07/RTI%20Rules%20Final%20PDF.pdf",
    },
    portal: {
      title: "RTI Online guidelines and FAQ, Department of Personnel and Training",
      url: "https://rtionline.gov.in/guidelines.php?request",
    },
  };

  /**
   * The quoted provisions, in the order the page lists them. Each has an id the agents
   * pass to lookup_section, a short title, the source kind and the exact text.
   */
  static ENTRIES = [
    {
      id: "2(f)",
      title: "Section 2(f): what counts as information",
      source: "act",
      text: "\"information\" means any material in any form, including records, documents, memos, e-mails, opinions, advices, press releases, circulars, orders, logbooks, contracts, reports, papers, samples, models, data material held in any electronic form and information relating to any private body which can be accessed by a public authority under any other law for the time being in force;",
    },
    {
      id: "2(i)",
      title: "Section 2(i): what counts as a record",
      source: "act",
      text: "\"record\" includes-- (a) any document, manuscript and file; (b) any microfilm, microfiche and facsimile copy of a document; (c) any reproduction of image or images embodied in such microfilm (whether enlarged or not); and (d) any other material produced by a computer or any other device;",
    },
    {
      id: "2(j)",
      title: "Section 2(j): the right to information",
      source: "act",
      text: "\"right to information\" means the right to information accessible under this Act which is held by or under the control of any public authority and includes the right to-- (i) inspection of work, documents, records; (ii) taking notes, extracts or certified copies of documents or records; (iii) taking certified samples of material; (iv) obtaining information in the form of diskettes, floppies, tapes, video cassettes or in any other electronic mode or through printouts where such information is stored in a computer or in any other device;",
    },
    {
      id: "3",
      title: "Section 3: right to information",
      source: "act",
      text: "Subject to the provisions of this Act, all citizens shall have the right to information.",
    },
    {
      id: "5(2)",
      title: "Section 5(2): Assistant PIOs, and five extra days",
      source: "act",
      text: "Without prejudice to the provisions of sub-section (1), every public authority shall designate an officer, within one hundred days of the enactment of this Act, at each sub-divisional level or other subdistrict level as a Central Assistant Public Information Officer or a State Assistant Public Information Officer, as the case may be, to receive the applications for information or appeals under this Act for forwarding the same forthwith to the Central Public Information Officer or the State Public Information Officer or senior officer specified under sub-section (1) of section 19 or the Central Information Commission or the State Information Commission, as the case may be: Provided that where an application for information or appeal is given to a Central Assistant Public Information Officer or a State Assistant Public Information Officer, as the case may be, a period of five days shall be added in computing the period for response specified under sub-section (1) of section 7.",
    },
    {
      id: "6(1)",
      title: "Section 6(1): how to ask",
      source: "act",
      text: "A person, who desires to obtain any information under this Act, shall make a request in writing or through electronic means in English or Hindi or in the official language of the area in which the application is being made, accompanying such fee as may be prescribed, to-- (a) the Central Public Information Officer or State Public Information Officer, as the case may be, of the concerned public authority; (b) the Central Assistant Public Information Officer or State Assistant Public Information Officer, as the case may be, specifying the particulars of the information sought by him or her: Provided that where such request cannot be made in writing, the Central Public Information Officer or State Public Information Officer, as the case may be, shall render all reasonable assistance to the person making the request orally to reduce the same in writing.",
    },
    {
      id: "6(2)",
      title: "Section 6(2): no reasons needed",
      source: "act",
      text: "An applicant making request for information shall not be required to give any reason for requesting the information or any other personal details except those that may be necessary for contacting him.",
    },
    {
      id: "6(3)",
      title: "Section 6(3): transfer to the right authority",
      source: "act",
      text: "Where an application is made to a public authority requesting for an information,-- (i) which is held by another public authority; or (ii) the subject matter of which is more closely connected with the functions of another public authority, the public authority, to which such application is made, shall transfer the application or such part of it as may be appropriate to that other public authority and inform the applicant immediately about such transfer: Provided that the transfer of an application pursuant to this sub-section shall be made as soon as practicable but in no case later than five days from the date of receipt of the application.",
    },
    {
      id: "7(1)",
      title: "Section 7(1): thirty days, or forty-eight hours",
      source: "act",
      text: "Subject to the proviso to sub-section (2) of section 5 or the proviso to sub-section (3) of section 6, the Central Public Information Officer or State Public Information Officer, as the case may be, on receipt of a request under section 6 shall, as expeditiously as possible, and in any case within thirty days of the receipt of the request, either provide the information on payment of such fee as may be prescribed or reject the request for any of the reasons specified in sections 8 and 9: Provided that where the information sought for concerns the life or liberty of a person, the same shall be provided within forty-eight hours of the receipt of the request.",
    },
    {
      id: "7(2)",
      title: "Section 7(2): no decision means refusal",
      source: "act",
      text: "If the Central Public Information Officer or State Public Information Officer, as the case may be, fails to give decision on the request for information within the period specified under sub-section (1), the Central Public Information Officer or State Public Information Officer, as the case may be, shall be deemed to have refused the request.",
    },
    {
      id: "7(5)",
      title: "Section 7(5): fees, and no fee below the poverty line",
      source: "act",
      text: "Where access to information is to be provided in the printed or in any electronic format, the applicant shall, subject to the provisions of sub-section (6), pay such fee as may be prescribed: Provided that the fee prescribed under sub-section (1) of section 6 and sub-sections (1) and (5) of section 7 shall be reasonable and no such fee shall be charged from the persons who are of below poverty line as may be determined by the appropriate Government.",
    },
    {
      id: "7(6)",
      title: "Section 7(6): free if the time limit is missed",
      source: "act",
      text: "Notwithstanding anything contained in sub-section (5), the person making request for the information shall be provided the information free of charge where a public authority fails to comply with the time limits specified in sub-section (1).",
    },
    {
      id: "7(8)",
      title: "Section 7(8): a refusal must give reasons",
      source: "act",
      text: "Where a request has been rejected under sub-section (1), the Central Public Information Officer or State Public Information Officer, as the case may be, shall communicate to the person making the request,-- (i) the reasons for such rejection; (ii) the period within which an appeal against such rejection may be preferred; and (iii) the particulars of the appellate authority.",
    },
    {
      id: "7(9)",
      title: "Section 7(9): the form you ask for",
      source: "act",
      text: "An information shall ordinarily be provided in the form in which it is sought unless it would disproportionately divert the resources of the public authority or would be detrimental to the safety or preservation of the record in question.",
    },
    {
      id: "8(1)",
      title: "Section 8(1): exemptions",
      source: "act",
      text: "Notwithstanding anything contained in this Act, there shall be no obligation to give any citizen,-- (a) information, disclosure of which would prejudicially affect the sovereignty and integrity of India, the security, strategic, scientific or economic interests of the State, relation with foreign State or lead to incitement of an offence; (b) information which has been expressly forbidden to be published by any court of law or tribunal or the disclosure of which may constitute contempt of court; (c) information, the disclosure of which would cause a breach of privilege of Parliament or the State Legislature; (d) information including commercial confidence, trade secrets or intellectual property, the disclosure of which would harm the competitive position of a third party, unless the competent authority is satisfied that larger public interest warrants the disclosure of such information; (e) information available to a person in his fiduciary relationship, unless the competent authority is satisfied that the larger public interest warrants the disclosure of such information; (f) information received in confidence from foreign Government; (g) information, the disclosure of which would endanger the life or physical safety of any person or identify the source of information or assistance given in confidence for law enforcement or security purposes; (h) information which would impede the process of investigation or apprehension or prosecution of offenders; (i) cabinet papers including records of deliberations of the Council of Ministers, Secretaries and other officers: Provided that the decisions of Council of Ministers, the reasons thereof, and the material on the basis of which the decisions were taken shall be made public after the decision has been taken, and the matter is complete, or over: Provided further that those matters which come under the exemptions specified in this section shall not be disclosed; (j) information which relates to personal information;",
      note: "Clause (j) was substituted by the Digital Personal Data Protection Act, 2023 (22 of 2023), section 44, with effect from 13-11-2025.",
    },
    {
      id: "8(2)",
      title: "Section 8(2): public interest",
      source: "act",
      text: "Notwithstanding anything in the Official Secrets Act, 1923 (19 of 1923) nor any of the exemptions permissible in accordance with sub-section (1), a public authority may allow access to information, if public interest in disclosure outweighs the harm to the protected interests.",
    },
    {
      id: "8(3)",
      title: "Section 8(3): records older than twenty years",
      source: "act",
      text: "Subject to the provisions of clauses (a), (c) and (i) of sub-section (1), any information relating to any occurrence, event or matter which has taken place, occurred or happened twenty years before the date on which any request is made under section 6 shall be provided to any person making a request under that section: Provided that where any question arises as to the date from which the said period of twenty years has to be computed, the decision of the Central Government shall be final, subject to the usual appeals provided for in this Act.",
    },
    {
      id: "9",
      title: "Section 9: copyright",
      source: "act",
      text: "Without prejudice to the provisions of section 8, a Central Public Information Officer or a State Public Information Officer, as the case may be, may reject a request for information where such a request for providing access would involve an infringement of copyright subsisting in a person other than the State.",
    },
    {
      id: "10(1)",
      title: "Section 10(1): the rest of the record",
      source: "act",
      text: "Where a request for access to information is rejected on the ground that it is in relation to information which is exempt from disclosure, then, notwithstanding anything contained in this Act, access may be provided to that part of the record which does not contain any information which is exempt from disclosure under this Act and which can reasonably be severed from any part that contains exempt information.",
    },
    {
      id: "19(1)",
      title: "Section 19(1): first appeal",
      source: "act",
      text: "Any person who, does not receive a decision within the time specified in sub-section (1) or clause (a) of sub-section (3) of section 7, or is aggrieved by a decision of the Central Public Information Officer or State Public Information Officer, as the case may be, may within thirty days from the expiry of such period or from the receipt of such a decision prefer an appeal to such officer who is senior in rank to the Central Public Information Officer or State Public Information Officer as the case may be, in each public authority: Provided that such officer may admit the appeal after the expiry of the period of thirty days if he or she is satisfied that the appellant was prevented by sufficient cause from filing the appeal in time.",
    },
    {
      id: "19(3)",
      title: "Section 19(3): second appeal",
      source: "act",
      text: "A second appeal against the decision under sub-section (1) shall lie within ninety days from the date on which the decision should have been made or was actually received, with the Central Information Commission or the State Information Commission: Provided that the Central Information Commission or the State Information Commission, as the case may be, may admit the appeal after the expiry of the period of ninety days if it is satisfied that the appellant was prevented by sufficient cause from filing the appeal in time.",
    },
    {
      id: "19(5)",
      title: "Section 19(5): the officer must justify a denial",
      source: "act",
      text: "In any appeal proceedings, the onus to prove that a denial of a request was justified shall be on the Central Public Information Officer or State Public Information Officer, as the case may be, who denied the request.",
    },
    {
      id: "19(6)",
      title: "Section 19(6): how fast an appeal is decided",
      source: "act",
      text: "An appeal under sub-section (1) or sub-section (2) shall be disposed of within thirty days of the receipt of the appeal or within such extended period not exceeding a total of forty-five days from the date of filing thereof, as the case may be, for reasons to be recorded in writing.",
    },
    {
      id: "Rule 3",
      title: "RTI Rules 2012, rule 3: fee and length (central)",
      source: "rules",
      text: "Application Fee.--An application under sub-section (1) of Section 6 of the Act shall be accompanied by a fee of rupees ten and shall ordinarily not contain more than five hundred words, excluding annexures, containing address of the Central Public Information Officer and that of the applicant: Provided that no application shall be rejected only on the ground that it contains more than five hundred words.",
    },
    {
      id: "Rule 4",
      title: "RTI Rules 2012, rule 4: fees for copies (central)",
      source: "rules",
      text: "Fees for providing information.--Fee for providing information under sub-section (4) of Section 4 and sub-sections (1) and (5) of Section 7 of the Act shall be charged at the following rates, namely :-- (a) rupees two for each page in A-3 or smaller size paper; (b) actual cost or price of a photocopy in large size paper; (c) actual cost or price for samples or models; (d) rupees fifty per diskette or floppy; (e) price fixed for a publication or rupees two per page of photocopy for extracts from the publication; (f) no fee for inspection of records for the first hour of inspection and a fee of rupees 5 for each subsequent hour or fraction thereof; and (g) so much of postal charge involved in supply of information that exceeds fifty rupees.",
    },
    {
      id: "Rule 5",
      title: "RTI Rules 2012, rule 5: no fee below the poverty line (central)",
      source: "rules",
      text: "Exemption from Payment of Fee.--No fee under rule 3 and rule 4 shall be charged from any person who, is below poverty line provided a copy of the certificate issued by the appropriate Government in this regard is submitted alongwith the application.",
    },
    {
      id: "Rule 8",
      title: "RTI Rules 2012, rule 8: papers for a second appeal (central)",
      source: "rules",
      text: "Appeal to the Commission.--Any person aggrieved by an order passed by the First Appellate Authority or by non-disposal of his appeal by the First Appellate Authority, may file an appeal to the Commission in the format given in the Appendix and shall be accompanied by the following documents, duly authenticated and verified by the appellant, namely: (i) a copy of the application submitted to the Central Public Information Officer; (ii) a copy of the reply received, if any, from the Central Public Information Officer; (iii) a copy of the appeal made to the First Appellate Authority; (iv) a copy of the Order received, if any, from the First Appellate Authority; (v) copies of other documents relied upon by the appellant and referred to in his appeal; and (vi) an index of the documents referred to in the appeal.",
    },
    {
      id: "Rule 10(3)",
      title: "RTI Rules 2012, rule 10(3): when first-appeal remedies count as used (central)",
      source: "rules",
      text: "For the purposes of sub-rule (2), a person shall be deemed to have availed of all the remedies available to him under the Act: (a) if he had filed an appeal before the First Appellate Authority and the First Appellate Authority or any other person competent to pass order on such appeal had made a final order on the appeal; or (b) where no final order has been made by the First Appellate Authority with regard to the appeal preferred, and a period of forty five days from the date on which such appeal was preferred has elapsed.",
    },
    {
      id: "RTI Online",
      title: "RTI Online portal: text limit, BPL and State authorities",
      source: "portal",
      text: "At present, the text of an application that can be uploaded at the prescribed column is confined to 3000 characters only. Only alphabets A-Z a-z number 0-9 and special characters , . - _ ( ) / @ : & ? \\ % are allowed in Text for RTI Request application. In case an application contains more than 3000 characters, it can be uploaded as an attachment, by using column \"Supporting document\". No RTI fee is required to be paid by any citizen who is below poverty line as per RTI Rules, 2012. However, the applicant must attach a copy of the certificate issued by the appropriate government in this regard, alongwith the application. As per RTI Act, no fee has to be paid for first appeal. Please do not file RTI applications through this portal for the public authorities under the State Governments, including Government of NCT Delhi. If filed, the application would be returned, without refund of amount.",
      note: "Quoted from the RTI Online guidelines page and home page. These are portal rules for central public authorities, not sections of the Act.",
    },
  ];

  /**
   * List the ids of every quoted provision, in page order.
   *
   * :return: The ids.
   */
  static ids() {
    const ids = [];
    for (const entry of ActText.ENTRIES) {
      ids.push(entry.id);
    }
    return ids;
  }

  /**
   * Find one quoted provision with its source.
   *
   * :param id: An id from ids(), such as "7(1)" or "Rule 3".
   * :return: A copy of the entry with sourceTitle and sourceUrl, or null when no entry
   *   has that id.
   */
  static find(id) {
    for (const entry of ActText.ENTRIES) {
      if (entry.id === id) {
        const source = ActText.SOURCES[entry.source];
        return {
          id: entry.id,
          title: entry.title,
          text: entry.text,
          note: entry.note || "",
          sourceTitle: source.title,
          sourceUrl: source.url,
        };
      }
    }
    return null;
  }
}
