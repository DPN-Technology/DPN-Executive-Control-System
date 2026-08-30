DPN EXECUTIVE CONTROL SYSTEM - SERVER MONITOR AGENT SETUP
Version: v18.5 Agent Ready Setup Kit

WHAT THIS DOES
This setup connects each DPN server/PC to the Executive Control System Command Center.
The agent reports CPU, RAM, disk, OS, IP, hostname, uptime, and command results.
The Command Center can queue controlled admin actions such as restart, shutdown, WAN isolation, and LAN/internal isolation.

IMPORTANT SAFETY NOTE
Shutdown and network-isolation commands are disabled by default. Enable them only on systems you own/manage and only after testing monitoring in safe mode.

PART 1 - SET THE ECS AGENT KEY
1. On the main ECS computer, open the main application folder.
2. Open or create the .env file.
3. Add this line:

   DPN_AGENT_API_KEY=CHANGE-THIS-TO-A-STRONG-KEY

4. Restart the ECS server.
5. Use this same key inside every server's AGENT_SETUP/agent-config.env file.

PART 2 - ADD EACH SERVER IN ECS
Open ECS in the browser and go to:

   Servers & Systems

Add each server like this:

   Name: DPN-118
   Host: the server IP address
   Port: 80, 8080, 22, 3389, or another reachable port
   Agent ID: DPN-118
   Monitor Protocol: agent
   System Type: Server / PC / Workstation / Gateway / Router / Firewall
   Clearance: Purple or Red

The Agent ID must match the DPN_AGENT_ID in agent-config.env exactly.
Example: DPN-118 must equal DPN-118.

PART 3 - WINDOWS SERVER SETUP
1. Copy the full ECS folder or at least these folders to the server:

   agents
   AGENT_SETUP

2. In AGENT_SETUP, copy:

   agent-config.example.env

   to:

   agent-config.env

3. Edit agent-config.env:

   DPN_CONTROL_URL=http://YOUR-ECS-IP:8080
   DPN_AGENT_ID=DPN-118
   DPN_AGENT_API_KEY=YOUR-KEY-FROM-ECS-ENV

4. Test it first by double-clicking:

   run-agent-windows.bat

5. Confirm the agent appears in ECS under Command Center / Agents.
6. To make it auto-start on boot, right-click this file and Run as Administrator:

   install-agent-windows-task.bat

PART 4 - LINUX SERVER SETUP
1. Copy the full ECS folder or at least these folders to the server:

   agents
   AGENT_SETUP

2. In AGENT_SETUP, copy:

   agent-config.example.env

   to:

   agent-config.env

3. Edit agent-config.env:

   DPN_CONTROL_URL=http://YOUR-ECS-IP:8080
   DPN_AGENT_ID=DPN-119
   DPN_AGENT_API_KEY=YOUR-KEY-FROM-ECS-ENV

4. Test it:

   cd AGENT_SETUP
   ./run-agent-linux.sh

5. Install it as a boot service:

   sudo ./install-agent-linux-service.sh

6. Check logs:

   sudo journalctl -u dpn-server-agent -f

PART 5 - ENABLE REAL COMMANDS
Keep these at 0 during testing:

   DPN_ALLOW_POWER_COMMANDS=0
   DPN_ALLOW_NETWORK_ISOLATION=0
   DPN_ALLOW_INTERNAL_NETWORK_ISOLATION=0

When you are ready to allow actual shutdown/restart:

   DPN_ALLOW_POWER_COMMANDS=1

When you are ready to allow LAN/internal isolation:

   DPN_ALLOW_INTERNAL_NETWORK_ISOLATION=1
   DPN_LAN_INTERFACE=Ethernet       Windows example
   DPN_LAN_INTERFACE=eth0           Linux example

When you are ready to allow WAN/ISP isolation for gateways/routers/firewalls:

   DPN_ALLOW_NETWORK_ISOLATION=1
   DPN_WAN_INTERFACE=Ethernet       Windows example
   DPN_WAN_INTERFACE=eth0           Linux example

PART 6 - HOW TO FIND INTERFACE NAMES
Windows:

   netsh interface show interface

Linux:

   ip link show

PART 7 - COMMANDS SUPPORTED BY THE AGENT
The existing v10 agent supports:

   restart
   shutdown
   isolate_wan
   restore_wan
   isolate_network
   restore_network
   status

PART 8 - TROUBLESHOOTING
If the server does not show in Command Center:

1. Make sure ECS is running.
2. Make sure the agent key matches on both sides.
3. Make sure the Agent ID in ECS matches DPN_AGENT_ID exactly.
4. Make sure the monitored server can reach:

   http://YOUR-ECS-IP:8080

5. On Windows, allow Python through Windows Firewall if prompted.
6. On Linux, check:

   sudo journalctl -u dpn-server-agent -f

7. If commands say safe_mode true, that means the agent is working but real shutdown/isolation is still disabled in agent-config.env.

RECOMMENDED FIRST TEST
1. Leave all dangerous command flags set to 0.
2. Start the agent.
3. Confirm CPU/RAM/Disk updates in ECS.
4. Send a restart/shutdown command.
5. Confirm ECS shows safe_mode response instead of actually restarting.
6. After that, enable only the commands you actually need.
