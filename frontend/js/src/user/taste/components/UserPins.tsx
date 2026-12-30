/* eslint-disable jsx-a11y/anchor-is-valid */

import * as React from "react";

import * as _ from "lodash";

import { toast } from "react-toastify";
import { Link } from "react-router";
import GlobalAppContext from "../../../utils/GlobalAppContext";
import Loader from "../../../components/Loader";
import PinnedRecordingCard from "../../components/PinnedRecordingCard";
import { ToastMsg } from "../../../notifications/Notifications";

export type UserPinsProps = {
  user: ListenBrainzUser;
  pins: PinnedRecording[];
  totalCount: number;
  profileUrl?: string;
};

export type UserPinsState = {
  pins: PinnedRecording[];
  offset: number;
  loading: boolean;
  noMorePins: boolean;
};

export default class UserPins extends React.Component<
  UserPinsProps,
  UserPinsState
> {
  static contextType = GlobalAppContext;
  declare context: React.ContextType<typeof GlobalAppContext>;

  private DEFAULT_PINS_PER_PAGE = 25;

  constructor(props: UserPinsProps) {
    super(props);
    const { pins = [], totalCount } = props;
    this.state = {
      pins,
      offset: pins.length,
      loading: false,
      noMorePins: pins.length >= totalCount,
    };
  }

  handleLoadMore = async () => {
    const { offset, loading, noMorePins } = this.state;
    if (loading || noMorePins) {
      return;
    }

    const { user } = this.props;
    const { APIService } = this.context;
    this.setState({ loading: true });

    try {
      const response = await APIService.getPinsForUser(
        user.name,
        offset,
        this.DEFAULT_PINS_PER_PAGE
      );
      const newPins = response.pinned_recordings;
      const nextOffset = offset + newPins.length;
      this.setState((state) => {
        // A pin was deleted while this page was loading. Its offset is stale.
        if (state.offset !== offset) {
          return null;
        }
        return {
          pins: state.pins.concat(newPins),
          offset: nextOffset,
          noMorePins: !newPins.length || nextOffset >= response.total_count,
        };
      });
    } catch (error) {
      toast.warn(
        <ToastMsg
          title="Could not load pin history"
          message={
            <>
              Something went wrong when we tried to load your pinned recordings,
              please try again or contact us if the problem persists.
              <br />
              <strong>
                {error.name}: {error.message}
              </strong>
            </>
          }
        />,
        { toastId: "load-pins-error" }
      );
    } finally {
      this.setState({ loading: false });
    }
  };

  removePinFromPinsList = (pin: PinnedRecording) => {
    // The server has already removed the pin, but its card is still animating.
    this.setState(({ offset }) => ({ offset: offset - 1 }));
    setTimeout(() => {
      this.setState(({ pins }) => ({
        pins: pins.filter((item) => item.row_id !== pin.row_id),
      }));
    }, 1000);
  };

  render() {
    const { user, profileUrl } = this.props;
    const { pins, loading, noMorePins } = this.state;
    const { currentUser } = this.context;

    return (
      <div>
        <div className="listen-header">
          <h3 className="header-with-line">
            {user.name === currentUser.name
              ? "Your"
              : `${_.startCase(user.name)}'s`}{" "}
            Pins
          </h3>
        </div>

        {pins.length === 0 && noMorePins && (
          <>
            <div className="lead text-center">No pins yet</div>

            {user.name === currentUser.name && (
              <>
                Pin one of your
                <Link to={`${profileUrl ?? "/my/listens/"}`}>
                  {" "}
                  recent Listens!
                </Link>
              </>
            )}
          </>
        )}

        {(pins.length > 0 || !noMorePins) && (
          <div>
            <div
              style={{
                height: 0,
                position: "sticky",
                top: "50%",
                zIndex: 1,
              }}
            >
              <Loader isLoading={loading} />
            </div>
            <div
              id="pinned-recordings"
              data-testid="pinned-recordings"
              style={{ opacity: loading ? "0.4" : "1" }}
            >
              {pins.map((pin) => {
                return (
                  <PinnedRecordingCard
                    key={pin.row_id}
                    pinnedRecording={pin}
                    isCurrentUser={currentUser?.name === user?.name}
                    removePinFromPinsList={this.removePinFromPinsList}
                  />
                );
              })}
              <button
                className={`mt-4 btn w-100 ${
                  noMorePins ? "btn-secondary" : "btn-info"
                }`}
                disabled={loading || noMorePins}
                type="button"
                onClick={this.handleLoadMore}
                title="Load more…"
              >
                {noMorePins ? "No more pins to show" : "Load more…"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
}
