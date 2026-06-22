from pydantic import BaseModel
from typing import Optional

class SensorPayload(BaseModel):
    machine_id:   int     = 1
    depth_m:      Optional[float] = None
    rpm:          Optional[int]   = None
    current_a:    Optional[float] = None
    voltage_v:    Optional[float] = None
    temp_c:       Optional[float] = None
    pressure_bar: Optional[float] = None
    vibration_g:  Optional[float] = None
    lat:          Optional[float] = None
    lng:          Optional[float] = None

class EventPayload(BaseModel):
    machine_id: int = 1
    level:      str = "info"   # info | warning | error
    message:    str
