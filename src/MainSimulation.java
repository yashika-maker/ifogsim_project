package src;
public class MainSimulation {

    public static void main(String[] args) {
        try {
            SimulationRunner runner = new SimulationRunner();
            runner.run();
        } catch (Exception e) {
            e.printStackTrace();
        }
    }
}
