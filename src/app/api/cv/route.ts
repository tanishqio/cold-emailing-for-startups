import { CvError, processCv } from "@/lib/cv/processCv";

// POST /api/cv — multipart form with one "file" field holding the CV PDF.
export async function POST(request: Request) {
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return Response.json({ error: "Send the CV as a form upload with a file field." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return Response.json({ error: "Please choose a PDF file to upload." }, { status: 400 });
  }

  try {
    return Response.json(await processCv(file));
  } catch (error) {
    if (error instanceof CvError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("CV upload failed:", error);
    return Response.json({ error: "Something went wrong while saving your CV. Please try again." }, { status: 500 });
  }
}
