export function formatProcessingError(errorMessage) {
  if (!errorMessage) {
    return "An unexpected error occurred during processing. Please try again.";
  }

  try {
    const error = JSON.parse(errorMessage);

    const messages = [];

    if (error.unmatched_employee_ids?.length > 0) {
      messages.push(
        `The following employee IDs could not be found: ${error.unmatched_employee_ids.join(", ")}.`
      );
    }

    if (error.unmapped_locations?.length > 0) {
      messages.push(
        "Some employee locations could not be matched. Please verify the location details."
      );
    }

    return messages.length > 0
      ? messages.join(" ")
      : error.message || "Unable to process the uploaded file. Please check the data and try again.";

  } catch {
    return "Unable to process the uploaded file. Please check the data and try again.";
  }
}