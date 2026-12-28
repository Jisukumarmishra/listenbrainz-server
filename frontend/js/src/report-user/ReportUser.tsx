/*
 * listenbrainz-server - Server for the ListenBrainz project.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License along
 * with this program; if not, write to the Free Software Foundation, Inc.,
 * 51 Franklin Street, Fifth Floor, Boston, MA 02110-1301 USA
 */

import * as React from "react";
import NiceModal from "@ebay/nice-modal-react";
import GlobalAppContext from "../utils/GlobalAppContext";
import ReportUserModal from "./ReportUserModal";

type ReportUserButtonProps = {
  user: ListenBrainzUser;
  alreadyReported: boolean;
};

export default function ReportUserButton({
  user,
  alreadyReported,
}: ReportUserButtonProps) {
  const { APIService } = React.useContext(GlobalAppContext);
  const [reportedUser, setReportedUser] = React.useState<string>();
  const reported = alreadyReported || reportedUser === user.name;

  const handleSubmit = async (optionalReason?: string) => {
    await APIService.reportUser(user.name, optionalReason);
    setReportedUser(user.name);
  };

  return (
    <button
      className="btn btn-danger"
      style={{ float: "right" }}
      onClick={() => {
        NiceModal.show(ReportUserModal, {
          onSubmit: handleSubmit,
          reportedUserName: user.name,
        });
      }}
      type="button"
      disabled={reported}
    >
      {reported ? "Report Submitted" : "Report User"}
    </button>
  );
}
