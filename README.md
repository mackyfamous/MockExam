# Mock Exam Web App

A browser-based mock exam application built with HTML, CSS, and
JavaScript.

## Features

-   3-hour global countdown timer
-   Timer pauses on **Submit**, resumes on **Next**
-   Questions grouped by **Category (A--Z)**
-   Randomized questions within each category
-   Score tracking
-   Review page with answers and explanations

------------------------------------------------------------------------

## Deployment (GitHub Pages)

1.  Upload these files to the repository root:

```{=html}
<!-- -->
```
    index.html
    styles.css
    app.js

2.  Go to **Settings → Pages**
3.  Under **Build and deployment**:
    -   Source: Deploy from a branch
    -   Branch: main
    -   Folder: / (root)
4.  Save.

Your site will be available at:

    https://YOUR_USERNAME.github.io/YOUR_REPOSITORY_NAME/

------------------------------------------------------------------------

## Data Source (Google Apps Script)

This project loads questions from a Google Apps Script Web App endpoint.

To configure:

1.  Create a Google Apps Script project.
2.  Deploy it as a Web App.
3.  Set access to **Anyone**.
4.  Copy the Web App URL.
5.  In `app.js`, set:

``` javascript
const DATA_SOURCE_MODE = "gdrive";
const DATA_URL = "YOUR_WEB_APP_URL";
```

Do not commit private links to public repositories.

------------------------------------------------------------------------

## JSON Format

Supports either:

``` json
[
  {
    "category": "Math",
    "directions": "Answer the question.",
    "text": "Sample question?",
    "choices": ["A", "B", "C"],
    "answer": "2",
    "explanation": "Explanation text."
  }
]
```

or

``` json
{
  "questions": [ ... ]
}
```

`answer` uses a 1-based index.

------------------------------------------------------------------------

## Notes

This is a client-side application. Question data returned from the
endpoint is visible in the browser.
