"""Where the two ways of a local line part before a stop: 72 m from the straight piece of the stop to the way (look_mono.py). Two legs: the arms of the stop
and the next leg of the way stand 36 to 48 m from them."""
import look_mono


def make(finish, mode):
    look_mono.make(finish, mode, fan=True)
