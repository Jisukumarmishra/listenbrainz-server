import * as React from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { screen } from "@testing-library/react";
import { UserTastesWrapper } from "../../../src/user/taste/UserTaste";
import * as pinData from "../../__mocks__/userPinsProps.json";
import * as feedbackData from "../../__mocks__/userFeedbackProps.json";
import { ReactQueryWrapper } from "../../test-react-query";
import { renderWithProviders } from "../../test-utils/rtl-test-utils";

describe("UserTastesWrapper", () => {
  it("uses the pin and feedback counts from the Tastes response", async () => {
    const router = createMemoryRouter([
      {
        path: "/",
        element: <UserTastesWrapper />,
        loader: () => ({
          user: pinData.user,
          feedback: feedbackData.feedback.slice(0, 1),
          feedback_count: 1,
          pins: pinData.pins.slice(0, 1),
          pin_count: 1,
        }),
      },
    ]);

    renderWithProviders(
      <RouterProvider router={router} />,
      {},
      { wrapper: ReactQueryWrapper },
      false
    );

    expect(
      await screen.findByRole("button", { name: "No more pins to show" })
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "No more feedback to show" })
    ).toBeDisabled();
  });
});
